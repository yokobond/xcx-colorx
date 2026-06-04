# ColorX
An example extension for [Xcratch](https://xcratch.github.io/)

This extension provides blocks for extracting numerical color data from the stage and converting between RGB and HSV color spaces.


## ✨ What You Can Do With This Extension

Play [Example Project](https://xcratch.github.io/editor/#https://yokobond.github.io/xcx-colorx/projects/example.sb3) to look at what you can do with "ColorX" extension. 
<iframe src="https://xcratch.github.io/editor/player#https://yokobond.github.io/xcx-colorx/projects/example.sb3" width="540px" height="460px"></iframe>

Drag the `color picker` sprite to display the color of the background or sprite beneath it on the `detected color` sprite.


## 🧩 Available Blocks

### 1. Color Sensing
* **`color below costume [COMPONENT]`**
  * Gets the median color component (R / G / B / H / S / V) below the opaque parts of the sprite's costume, returning a value from 0 to 100.
* **`color below costume [COLOR] [COMPONENT]`**
  * Gets the median color component (R / G / B / H / S / V) below the specified color in the sprite's costume, returning a value from 0 to 100.

### 2. Color Composition
* **`R [R] G [G] B [B] A [A] as color`**
  * Creates a Scratch color number from the specified RGB + opacity values (0 to 100).
* **`H [H] S [S] V [V] A [A] as color`**
  * Creates a Scratch color number from the specified HSV + opacity values (0 to 100).

### 3. Color Conversion
* **`[COLOR] [COMPONENT]`**
  * Extracts the value (0 to 100) of the specified component (R / G / B / H / S / V / A) from a Scratch color.
* **`R [R] G [G] B [B] [HSV_COMPONENT]`**
  * Converts RGB values (0 to 100) to the specified HSV component (H / S / V), returning a value from 0 to 100.
* **`H [H] S [S] V [V] [RGB_COMPONENT]`**
  * Converts HSV values (0 to 100) to the specified RGB component (R / G / B), returning a value from 0 to 100.

## How to Use in Xcratch

This extension can be used with other extension in [Xcratch](https://xcratch.github.io/). 
1. Open [Xcratch Editor](https://xcratch.github.io/editor)
2. Click 'Add Extension' button
3. Select 'Extension Loader' extension
4. Type the module URL in the input field 
```
https://yokobond.github.io/xcx-colorx/dist/colorx.mjs
```
5. Click 'OK' button
6. Now you can use the blocks of this extension


## Development

### Install Dependencies

```sh
npm install
```

### Setup Development Environment

Change ```vmSrcOrg``` to your local ```scratch-vm``` directory in ```./scripts/setup-dev.js``` then run setup-dev script to setup development environment.

```sh
npm run setup-dev
```

### Bundle into a Module

Run build script to bundle this extension into a module file which could be loaded on Xcratch.

```sh
npm run build
```

### Watch and Bundle

Run watch script to watch the changes of source files and bundle automatically.

```sh
npm run watch
```

### Test

Run test script to test this extension.

```sh
npm run test
```

### Versioning and Deployment

This project uses npm version commands and GitHub Actions for versioning and deployment.

#### Create a New Version

Use npm version command to update the version number. This will automatically:
1. Update version in `package.json`
2. Run the build script
3. Create version-specific build files in `dist/{version}/`
4. Update `dist/versions.json` with the new version info
5. Create a git commit and tag

```sh
# Patch version (1.3.0 → 1.3.1)
npm version patch

# Minor version (1.3.1 → 1.4.0)
npm version minor

# Major version (1.4.0 → 2.0.0)
npm version major
```

#### Deploy to GitHub Pages

After creating a new version, push the tag to trigger automatic deployment:

```sh
# Push the version tag
git push origin v1.4.0

# Or push all tags
git push --tags
```

The GitHub Actions workflow will:
1. Build the extension
2. Deploy `dist/`, `projects/`, and `README.md` to GitHub Pages

You can also manually trigger deployment from the Actions tab in GitHub.

#### Version Information

All build versions are recorded in `dist/versions.json`:

```json
{
  "extensionId": "colorx",
  "latest": "1.0.0",
  "versions": [
    {
      "version": "1.0.0",
      "buildDate": "2025-10-19T12:34:56.789Z",
      "module": "1.0.0/colorx.mjs"
    }
  ]
}
```


## 🏠 Home Page

Open this page from [https://yokobond.github.io/xcx-colorx/](https://yokobond.github.io/xcx-colorx/)


## 🤝 Contributing

Contributions, issues and feature requests are welcome!<br />Feel free to check [issues page](https://github.com/yokobond/xcx-colorx/issues). 
