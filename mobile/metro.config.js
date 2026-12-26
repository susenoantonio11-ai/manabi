const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
// Suara huruf dan percakapan memakai berkas yang sama dengan web, tidak disalin ke folder ini
config.watchFolders = [path.resolve(__dirname, "../frontend/public/intro"), path.resolve(__dirname, "../frontend/public/choukai")];
module.exports = config;
