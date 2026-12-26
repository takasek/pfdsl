#import <AppKit/AppKit.h>
#import <WebKit/WebKit.h>
#import <PDFKit/PDFKit.h>

static NSArray<NSNumber *> *center_rgba(NSBitmapImageRep *image) {
 NSColor *center = [[image colorAtX:image.pixelsWide / 2 y:image.pixelsHigh / 2] colorUsingColorSpace:NSColorSpace.sRGBColorSpace];
 return @[@(center.redComponent), @(center.greenComponent), @(center.blueComponent), @(center.alphaComponent)];
}

@interface ExportProbe : NSObject <WKNavigationDelegate>
@property WKWebView *view;
@property NSString *svg;
@property NSString *pngPath;
@property NSMutableDictionary *result;
@property BOOL pngDone;
@end
@implementation ExportProbe
- (void)webView:(WKWebView *)view didFinishNavigation:(WKNavigation *)navigation {
 [view callAsyncJavaScript:@"const bytes = await PFDExport.svgToPng(svg); return Array.from(bytes);" arguments:@{@"svg": self.svg} inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:^(id value, NSError *error) {
  if (error) self.result[@"pngError"] = error.localizedDescription;
  else {
   NSMutableData *data = [NSMutableData data]; for (NSNumber *number in (NSArray *)value) {uint8_t b = number.unsignedCharValue; [data appendBytes:&b length:1];}
   [data writeToFile:self.pngPath atomically:YES];
   NSBitmapImageRep *image = [NSBitmapImageRep imageRepWithData:data];
   self.result[@"pngWidth"] = @(image.pixelsWide); self.result[@"pngHeight"] = @(image.pixelsHigh);
   NSColor *corner = [[image colorAtX:0 y:0] colorUsingColorSpace:NSColorSpace.deviceRGBColorSpace];
   self.result[@"whiteCorner"] = @(corner.redComponent > .99 && corner.greenComponent > .99 && corner.blueComponent > .99 && corner.alphaComponent > .99);
   self.result[@"centerRGBA"] = center_rgba(image);
  }
  self.pngDone = YES;
 }];
}
@end
static void inspect_pdf(ExportProbe *probe, NSString *path) {
  PDFDocument *document = [[PDFDocument alloc] initWithURL:[NSURL fileURLWithPath:path]];
  probe.result[@"pdfPages"] = @(document.pageCount);
  if (document.pageCount == 0) return;
  PDFPage *firstPage = [document pageAtIndex:0];
  NSRect bounds = [firstPage boundsForBox:kPDFDisplayBoxMediaBox];
  probe.result[@"pdfWidth"] = @(bounds.size.width); probe.result[@"pdfHeight"] = @(bounds.size.height); probe.result[@"pdfText"] = document.string ?: @"";
  NSImage *thumbnail = [firstPage thumbnailOfSize:NSMakeSize(962,722) forBox:kPDFDisplayBoxMediaBox];
  NSBitmapImageRep *bitmap = [NSBitmapImageRep imageRepWithData:thumbnail.TIFFRepresentation];
  probe.result[@"pdfCenterRGBA"] = center_rgba(bitmap);
  [[bitmap representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:[path stringByAppendingString:@".png"] atomically:YES];
}
int main(int argc, const char **argv) {
 @autoreleasepool {
  if (argc != 5) return 2;
  [NSApplication sharedApplication]; [NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];
  ExportProbe *probe = [ExportProbe new]; probe.result = [NSMutableDictionary dictionary];
  probe.svg = [NSString stringWithContentsOfFile:@(argv[1]) encoding:NSUTF8StringEncoding error:nil];
  NSString *script = [NSString stringWithContentsOfFile:@(argv[2]) encoding:NSUTF8StringEncoding error:nil];
  inspect_pdf(probe, @(argv[3]));
  probe.pngPath = @(argv[4]);
  WKWebViewConfiguration *configuration = [WKWebViewConfiguration new]; configuration.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
  [configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:script injectionTime:WKUserScriptInjectionTimeAtDocumentEnd forMainFrameOnly:YES]];
  probe.view = [[WKWebView alloc] initWithFrame:NSMakeRect(0,0,800,600) configuration:configuration]; probe.view.navigationDelegate = probe;
  [probe.view loadHTMLString:@"<!doctype html><html><body></body></html>" baseURL:nil];
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:35];
  while (!probe.pngDone && deadline.timeIntervalSinceNow > 0) [[NSRunLoop currentRunLoop] runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:.02]];
  if (!probe.pngDone) return 3;
  NSData *json = [NSJSONSerialization dataWithJSONObject:probe.result options:0 error:nil]; puts([[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding].UTF8String);
  return probe.result[@"pngError"] ? 1 : 0;
 }
}
