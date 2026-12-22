import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
}));

jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WhenUnlockedThisDeviceOnly' },
  getGenericPassword: jest.fn(async () => false),
  setGenericPassword: jest.fn(async () => true),
  resetGenericPassword: jest.fn(async () => true),
}));

jest.mock('react-native-blob-util', () => ({
  config: jest.fn(),
  fs: { dirs: { CacheDir: '/tmp' } },
  media: {},
  open: {},
}));

jest.mock('react-native-share', () => ({
  open: jest.fn(async () => ({})),
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({ didCancel: true })),
}));

jest.mock('@react-native-community/datetimepicker', () => ({
  DateTimePickerAndroid: { open: jest.fn() },
}));

jest.mock('lucide-react-native', () => {
  const ReactMock = require('react');
  return new Proxy(
    {},
    {
      get: (_target, prop) =>
        function MockIcon(props) {
          return ReactMock.createElement('View', {
            testID: `icon-${String(prop)}`,
            ...props,
          });
        },
    },
  );
});

jest.mock('axios', () => {
  const instance = {
    get: jest.fn(async () => ({ data: { setupRequired: false } })),
    post: jest.fn(async () => ({ data: {} })),
    patch: jest.fn(async () => ({ data: {} })),
    delete: jest.fn(async () => ({ data: {} })),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
  };
  return {
    __esModule: true,
    default: {
      create: jest.fn(() => instance),
      get: jest.fn(async () => ({ data: { status: 'ok' } })),
    },
  };
});

import App from '../src/app/App';

test('renders WellFlow root application without crashing', async () => {
  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  expect(tree).toBeTruthy();
  await ReactTestRenderer.act(async () => {
    tree.unmount();
  });
});
