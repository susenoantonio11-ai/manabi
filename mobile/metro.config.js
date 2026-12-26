const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
// Suara, daftar bahasa, dan penulis nama katakana memakai berkas yang sama dengan web, tidak disalin ke folder ini
config.watchFolders = [path.resolve(__dirname, "../frontend/public/intro"), path.resolve(__dirname, "../frontend/public/choukai"), path.resolve(__dirname, "../frontend/src/lib"), path.resolve(__dirname, "../frontend/src/components/intro")];
// Berkas di luar folder ini tetap memakai pustaka aplikasi
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
module.exports = config;
