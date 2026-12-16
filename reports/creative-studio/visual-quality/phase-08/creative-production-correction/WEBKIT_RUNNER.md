# Session-local WebKit runner

Playwright Core's WebKit 27.2 bundle required additional libraries on this Debian Trixie image. The earlier full Docker image pull exhausted Docker layer storage. This run used user-local package extraction, without requiring a change to the host package installation or Docker cache.

The downloaded packages were `libgtk-4-1`, `libgraphene-1.0-0`, `libharfbuzz-icu0`, `libmanette-0.2-0`, `libhyphen0`, `libgles2`, `libglvnd0`, `libcloudproviders0`, `libepoxy0`, `libbacktrace0`, `libcairo-script-interpreter2`, `libhidapi-hidraw0`, and `liblzo2-2`. The source was the Cloud-configured Debian snapshot. Each package was extracted using `dpkg-deb -x` to `/tmp/phase08-webkit-libs/root`.

The launcher exports the Playwright WPE bundle's exec, injected-bundle and inspector-resource directories. Its library path is the bundle's `lib`, its `sys/lib`, and the unpacked Debian library directory. It accepts the standard Playwright CLI flags. The workflow harness accepts its path through `PHASE08_WEBKIT_PATH`.

Backend startup and VP8 export were exercised through the matrix. General Docker storage has not been enlarged or cleaned. The small unpacked-library workflow removes Docker storage from this verification path.

[Downloaded package versions and checksums](verification/webkit-packages.txt)
