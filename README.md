# Tab Audit Helper 🚀

A lightweight, zero-background-overhead Chrome Extension that helps you audit and clean up your browser tabs by highlighting duplicate URLs, sorting tabs by age, and displaying their memory activity status.

## Features
- **Zero Polling Overhead:** Only pulls metrics when the extension popup is opened.
- **Duplicate Detection:** Instantly flags and highlights repetitive open tab URLs.
- **Activity Status Mapping:** Identifies which tabs are actively running or discarded ("sleeping").
- **Smart Window Tracking:** Preserves focus monitoring across multi-monitor or multi-window setups.
- **Snug Design:** Highly tight layout layout designed to maximize viewable tab title space.

## Installation / How to Run Locally

1. **Download the Code:** Clone this repository or download the source directory as a `.zip` file and extract it to your computer.
2. **Open Extensions Page:** Open Google Chrome and navigate to `chrome://extensions/`.
3. **Enable Developer Mode:** Toggle the **Developer mode** switch located in the top-right corner of the window.
4. **Load the Project:** Click the **Load unpacked** button in the top-left corner and select the project directory folder containing the `manifest.json` file.

## Manifest Configuration Permissions
This project uses minimal, secure manifest hooks:
- `tabs`: Necessary to read tab titles, URLs, and memory discard states.
- `storage`: Preserves layout options toggles and tracks historical lifecycle tracking epochs.