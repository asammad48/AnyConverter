# Media codec compatibility

MP4 and WebM use browser-native parsing and frame seek. The decoder waits for the seek and a browser presentation turn before capturing the bitmap. The canonical renderer only accepts a decoded frame tagged with the requested clip time. Returning to a pending preview omits the footage and shows a status. Export waits for the requested frame before drawing. Closing a source cancels outstanding decode listeners and revokes its temporary URL.

Timing follows the shot. Short footage holds its last decoded frame. Long footage stops when the shot ends. Source soundtrack audio is ignored and the layer explicitly discloses that. Authored timeline music and cues remain independent.

The illustrative effects cap is now 2,560 source pixels on the longest side for stills and 1,280 for live footage. A 1,280-pixel photo no longer loses resolution to the previous 768-pixel effects cap. A controlled export bit-rate and high-resolution effects benchmark remains unverified. [Media test](checks/media-security.json) · [Browser checks and measured codecs](checks/)

The fade stress case introduced an 18-frame overlap between 1280 × 720 and 360 × 640 footage, with phone and browser treatments and duotone enabled. Both sources independently advanced during the overlap, and the composite at frame 80 matched exactly after a forward and reverse seek. A separate VFR fixture checked the first frame, a later timestamp and a repeated first sample. [Overlap video](exports/two-source-overlap.webm) · [Overlap capture and checks](checks/video-overlap.json)

Firefox 157 and WebKit 27.2 exercised the media editor, archive recovery and native VP8 export in the Cloud host. Firefox used writable profile folders and compatibility settings in its test launcher. WebKit used separately provisioned host libraries. [Firefox](checks/firefox.json) · [WebKit](checks/webkit.json)

A resizing-only proxy compared the 1,280-pixel source Earth photo with a version downsampled to 768 pixels and back. Full-frame SSIM was 0.992796, with luma SSIM 0.980297 after normalizing levels. This isolates resampling and excludes the encoder and treatment arithmetic. [Resampling proxy](checks/effect-resampling-proxy.txt)
