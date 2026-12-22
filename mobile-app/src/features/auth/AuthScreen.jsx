import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRight,
  AtSign,
  Hash,
  KeyRound,
  LogIn,
  Mail,
  Server,
  ShieldCheck,
  Sparkles,
  Store,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import http, { getErrorMessage } from '../../shared/api/httpClient';
import { getApiBaseUrl } from '../../shared/api/serverConfig';
import { saveStoredToken } from '../../shared/api/tokenStorage';
import { useTheme } from '../../shared/theme/ThemeProvider';
import {
  EMAIL_REGEX,
  isValidLoginIdentifier,
  isValidUsername,
} from '../../shared/utils/validation';
import {
  BannerMessage,
  BrandMark,
  Button,
  ServerUrlModal,
  TextField,
  ThemeModeBar,
} from '../../shared/components';

const INITIAL_SIGNUP = {
  shopName: '',
  name: '',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function AuthScreen({ onAuthenticated }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());

  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [signupForm, setSignupForm] = useState(INITIAL_SIGNUP);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    if (nextMode === 'signup') {
      setNotice('');
    }
  };

  const updateLoginField = (key, value) => {
    setLoginForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const updateSignupField = (key, value) => {
    setSignupForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const handleLogin = async () => {
    const loginId = loginForm.username.trim().toLowerCase();
    if (!loginId) {
      setError('Enter your username, email, or user code.');
      return;
    }
    if (!isValidLoginIdentifier(loginId)) {
      setError('Enter a valid username, email, or user code (e.g. X001).');
      return;
    }
    if (!loginForm.password) {
      setError('Enter your password.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const { data } = await http.post('/auth/login', {
        username: loginId,
        password: loginForm.password,
      });
      await saveStoredToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'We could not sign you in. Check your username and password.',
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignup = async () => {
    const shopName = signupForm.shopName.trim();
    const name = signupForm.name.trim();
    const username = signupForm.username.trim().toLowerCase();
    const email = signupForm.email.trim().toLowerCase();

    if (shopName.length < 2) {
      setError('Enter a shop name with at least 2 characters.');
      return;
    }
    if (name.length < 2) {
      setError('Enter your full name (at least 2 characters).');
      return;
    }
    if (!isValidUsername(username)) {
      setError(
        'Username must be 3–50 characters using letters, numbers, dots, underscores, or hyphens.',
      );
      return;
    }
    if (email && !EMAIL_REGEX.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (signupForm.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (signupForm.password !== signupForm.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { data } = await http.post('/auth/signup', {
        shopName,
        name,
        username,
        email: email || null,
        password: signupForm.password,
      });
      const createdUser = data.user;
      setLoginForm({
        username: createdUser?.username || username,
        password: '',
      });
      setSignupForm(INITIAL_SIGNUP);
      setMode('login');
      setNotice(
        `Account created! Your User Code is ${createdUser?.userCode || ''}. Sign in below with your username and password.`,
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'We could not create your account. Please try again.',
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const isSignup = mode === 'signup';

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.canvas }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 16) + 8,
            paddingBottom: Math.max(insets.bottom, 20) + 14,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <BrandMark />
          <ThemeModeBar variant="pill" />
        </View>

        <View
          style={[
            styles.storyPill,
            { backgroundColor: colors.greenPale, borderColor: colors.greenPaleBorder },
          ]}
        >
          <Sparkles size={14} color={colors.greenText} />
          <Text style={[styles.storyPillText, { color: colors.greenText }]}>
            {isSignup ? 'NEW USER · SIGN UP' : 'EXISTING USER · SIGN IN'}
          </Text>
        </View>

        <Text style={[styles.heading, { color: colors.inkStrong }]}>
          {isSignup ? 'Create your account' : 'Sign in to your shop'}
        </Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          {isSignup
            ? 'Register first so the server assigns your sequential User Code (X001, X002, …) automatically.'
            : 'Log in directly with your username and password to open your code-scoped workspace.'}
        </Text>

        <View
          style={[
            styles.modeTrack,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
          ]}
        >
          <Pressable
            onPress={() => switchMode('login')}
            accessibilityRole="tab"
            accessibilityState={{ selected: !isSignup }}
            style={[
              styles.modeTab,
              !isSignup && [
                styles.modeTabActive,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ],
            ]}
          >
            <LogIn
              size={15}
              color={!isSignup ? colors.greenText : colors.muted}
            />
            <Text
              style={[
                styles.modeTabText,
                { color: !isSignup ? colors.greenText : colors.muted },
              ]}
            >
              Sign In
            </Text>
          </Pressable>

          <Pressable
            onPress={() => switchMode('signup')}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSignup }}
            style={[
              styles.modeTab,
              isSignup && [
                styles.modeTabActive,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ],
            ]}
          >
            <UserPlus
              size={15}
              color={isSignup ? colors.greenText : colors.muted}
            />
            <Text
              style={[
                styles.modeTabText,
                { color: isSignup ? colors.greenText : colors.muted },
              ]}
            >
              Sign Up
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          {notice ? (
            <BannerMessage
              type="success"
              message={notice}
              onDismiss={() => setNotice('')}
            />
          ) : null}

          {error ? (
            <BannerMessage
              type="error"
              message={error}
              onDismiss={() => setError('')}
            />
          ) : null}

          {!isSignup ? (
            <View style={styles.formStack}>
              <TextField
                label="Username"
                required
                value={loginForm.username}
                onChangeText={(val) => updateLoginField('username', val)}
                placeholder="e.g. username, email, or X001"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={254}
                leftIcon={<User size={16} color={colors.mutedSoft} />}
                returnKeyType="next"
              />

              <TextField
                label="Password"
                required
                value={loginForm.password}
                onChangeText={(val) => updateLoginField('password', val)}
                placeholder="Enter your password"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={128}
                leftIcon={<KeyRound size={16} color={colors.mutedSoft} />}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />

              <Button
                title="Sign in"
                loading={busy}
                rightIcon={<ArrowRight size={17} color="#ffffff" />}
                onPress={handleLogin}
                style={styles.submitBtn}
              />

              <View style={styles.switchRow}>
                <Text style={[styles.switchPrompt, { color: colors.muted }]}>
                  New user?
                </Text>
                <Pressable onPress={() => switchMode('signup')} hitSlop={8}>
                  <Text style={[styles.switchLink, { color: colors.greenText }]}>
                    Create an account first
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.formStack}>
              <View
                style={[
                  styles.codeBox,
                  {
                    backgroundColor: colors.greenPale,
                    borderColor: colors.greenPaleBorder,
                  },
                ]}
              >
                <View
                  style={[
                    styles.codeIconWrap,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.greenPaleBorder,
                    },
                  ]}
                >
                  <Hash size={16} color={colors.greenText} />
                </View>
                <View style={styles.codeCopy}>
                  <Text style={[styles.codeLabel, { color: colors.greenText }]}>
                    AUTO-ASSIGNED USER CODE
                  </Text>
                  <Text style={[styles.codeValue, { color: colors.inkStrong }]}>
                    X001 · X002 · …
                  </Text>
                  <Text style={[styles.codeHint, { color: colors.inkSoft }]}>
                    Assigned automatically in sequence by the server when your account is created.
                  </Text>
                </View>
              </View>

              <TextField
                label="Shop name"
                required
                value={signupForm.shopName}
                onChangeText={(val) => updateSignupField('shopName', val)}
                placeholder="e.g. Shree Sai Borewell"
                maxLength={160}
                leftIcon={<Store size={16} color={colors.mutedSoft} />}
              />

              <TextField
                label="Full name"
                required
                value={signupForm.name}
                onChangeText={(val) => updateSignupField('name', val)}
                placeholder="Your full name"
                maxLength={120}
                leftIcon={<UserCheck size={16} color={colors.mutedSoft} />}
              />

              <TextField
                label="Username"
                required
                value={signupForm.username}
                onChangeText={(val) => updateSignupField('username', val)}
                placeholder="Choose a username"
                hint="3–50 characters: letters, numbers, dots, underscores, or hyphens."
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={50}
                leftIcon={<AtSign size={16} color={colors.mutedSoft} />}
              />

              <TextField
                label="Email address (optional)"
                value={signupForm.email}
                onChangeText={(val) => updateSignupField('email', val)}
                placeholder="you@yourshop.in"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={254}
                leftIcon={<Mail size={16} color={colors.mutedSoft} />}
              />

              <TextField
                label="Password"
                required
                value={signupForm.password}
                onChangeText={(val) => updateSignupField('password', val)}
                placeholder="Minimum 6 characters"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={128}
                leftIcon={<KeyRound size={16} color={colors.mutedSoft} />}
              />

              <TextField
                label="Confirm password"
                required
                value={signupForm.confirmPassword}
                onChangeText={(val) => updateSignupField('confirmPassword', val)}
                placeholder="Re-enter your password"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={128}
                leftIcon={<KeyRound size={16} color={colors.mutedSoft} />}
                returnKeyType="done"
                onSubmitEditing={handleSignup}
              />

              <Button
                title="Create account"
                loading={busy}
                rightIcon={<ArrowRight size={17} color="#ffffff" />}
                onPress={handleSignup}
                style={styles.submitBtn}
              />

              <View style={styles.switchRow}>
                <Text style={[styles.switchPrompt, { color: colors.muted }]}>
                  Already registered?
                </Text>
                <Pressable onPress={() => switchMode('login')} hitSlop={8}>
                  <Text style={[styles.switchLink, { color: colors.greenText }]}>
                    Sign in here
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        <Pressable
          onPress={() => setServerModalOpen(true)}
          style={[
            styles.serverBar,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={[styles.serverIcon, { backgroundColor: colors.greenPale }]}>
            <Server size={15} color={colors.greenText} />
          </View>
          <View style={styles.serverCopy}>
            <Text style={[styles.serverLabel, { color: colors.muted }]}>
              SERVER ENDPOINT
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.serverUrl, { color: colors.inkStrong }]}
            >
              {apiUrl}
            </Text>
          </View>
          <Text style={[styles.serverEdit, { color: colors.greenText }]}>
            Configure
          </Text>
        </Pressable>

        <View style={styles.privacyRow}>
          <ShieldCheck size={15} color={colors.muted} />
          <Text style={[styles.privacyText, { color: colors.muted }]}>
            Data isolated per User Code · Encrypted in Android Keystore
          </Text>
        </View>
      </ScrollView>

      <ServerUrlModal
        visible={serverModalOpen}
        onClose={() => setServerModalOpen(false)}
        onSaved={(savedUrl) => {
          setApiUrl(savedUrl);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    gap: 14,
    flexGrow: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  storyPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  storyPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
  },
  heading: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: -6,
  },
  modeTrack: {
    flexDirection: 'row',
    borderRadius: 13,
    borderWidth: 1,
    padding: 4,
    gap: 5,
  },
  modeTab: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  modeTabActive: {
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  modeTabText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  formStack: {
    gap: 14,
  },
  codeBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  codeIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  codeLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  codeValue: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  codeHint: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  submitBtn: {
    marginTop: 4,
    minHeight: 48,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 2,
  },
  switchPrompt: {
    fontSize: 13,
  },
  switchLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  serverBar: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  serverIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serverCopy: {
    flex: 1,
    minWidth: 0,
  },
  serverLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  serverUrl: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 1,
  },
  serverEdit: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  privacyText: {
    fontSize: 11.5,
    textAlign: 'center',
  },
});
