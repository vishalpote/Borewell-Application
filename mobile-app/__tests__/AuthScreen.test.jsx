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

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  SafeAreaProvider: ({ children }) => children,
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
    get: jest.fn(async () => ({ data: {} })),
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

import { ThemeProvider } from '../src/shared/theme/ThemeProvider';
import { AuthScreen } from '../src/features/auth/AuthScreen';

test('renders Sign In and switches to Sign Up with sequential user code info', async () => {
  let tree;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <ThemeProvider>
        <AuthScreen onAuthenticated={jest.fn()} />
      </ThemeProvider>,
    );
  });

  const root = tree.root;
  const textContent = () =>
    root
      .findAll((node) => typeof node.props?.children === 'string')
      .map((node) => node.props.children)
      .join(' | ');

  expect(textContent()).toContain('Sign in to your shop');
  expect(textContent()).toContain('Sign Up');

  const signUpTab = root.find(
    (node) =>
      node.props?.accessibilityRole === 'tab' &&
      node.props?.accessibilityState?.selected === false,
  );

  await ReactTestRenderer.act(async () => {
    signUpTab.props.onPress();
  });

  expect(textContent()).toContain('Create your account');
  expect(textContent()).toContain('X001 · X002 · …');

  await ReactTestRenderer.act(async () => {
    tree.unmount();
  });
});
