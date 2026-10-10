/* global __dirname */
const { withMainApplication, withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

function patch(contents) {
  if (contents.includes("add(SilentVideoPackage())")) return contents;
  const marker = "PackageList(this).packages.apply {";
  if (!contents.includes(marker)) throw new Error("Cannot register SilentVideoPackage");
  return contents.replace(marker, `${marker}\n              add(SilentVideoPackage())`);
}

module.exports = function withSilentVideo(config) {
  config = withMainApplication(config, (mod) => {
    mod.modResults.contents = patch(mod.modResults.contents);
    return mod;
  });
  return withDangerousMod(config, ["android", (mod) => {
    const target = path.join(mod.modRequest.platformProjectRoot, "app/src/main/java/com/vinixius99/pendingreportsmobile/SilentVideoPackage.kt");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(__dirname, "silent-video/SilentVideoPackage.kt"), target);
    return mod;
  }]);
};
module.exports.patch = patch;
