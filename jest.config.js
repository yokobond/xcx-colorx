module.exports = {
  testEnvironment: 'node',
  transform: {
    '^.+\\.jsx?$': 'babel-jest'
  },
  setupFilesAfterEnv: ['./test/setup-test.js'],
  moduleNameMapper: {
    '\\.(png|jpg|jpeg|gif|svg)$': '<rootDir>/test/mocks/fileMock.js',
    '^../../util/color$': '<rootDir>/../scratch-editor/packages/scratch-vm/src/util/color.js',
    '^../../util/cast$': '<rootDir>/../scratch-editor/packages/scratch-vm/src/util/cast.js',
    '^../../extension-support/block-type$': '<rootDir>/../scratch-editor/packages/scratch-vm/src/extension-support/block-type.js',
    '^../../extension-support/argument-type$': '<rootDir>/../scratch-editor/packages/scratch-vm/src/extension-support/argument-type.js'
  },
  testMatch: ['**/test/unit/**/*.test.js'],
};
