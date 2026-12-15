# @eventuras/lectio-plugin-installer

## 0.1.0

### Minor Changes

- f582c1e: New plugin: firmware installers on docs pages. A code block naming a firmware
  file becomes connect, download, check and install. The download is checked
  against its SHA-256 before anything reaches the device. The reader is walked
  through each step in English or Norwegian, and kept on the page while it
  installs. The device's own code, how to reach it and send it a file, is a small
  module in the device's project, handed to `installerClient`.
