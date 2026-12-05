module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    // Required for react-native-reanimated (and commonly used by navigation stacks)
    plugins: ["react-native-reanimated/plugin"]
  };
};


