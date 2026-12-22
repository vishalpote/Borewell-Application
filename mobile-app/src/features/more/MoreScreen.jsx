import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRight,
  Boxes,
  FilePlus2,
  FileText,
  LogOut,
  Package,
  Ruler,
  Server,
  Settings2,
  ShieldCheck,
  Store,
  Tags,
} from 'lucide-react-native';
import { getApiBaseUrl } from '../../shared/api/serverConfig';
import { useTheme } from '../../shared/theme/ThemeProvider';
import {
  AppHeader,
  Button,
  ServerUrlModal,
  ThemeModeBar,
} from '../../shared/components';

export function MoreScreen({ user, onLogout, navigation }) {
  const { colors } = useTheme();
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());

  const handleLogout = () => {
    Alert.alert(
      'Sign out?',
      'You will need to sign in again to access your shop workspace.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: onLogout },
      ],
    );
  };

  const groups = [
    {
      label: 'CATALOGUE MASTERS',
      items: [
        {
          title: 'Materials',
          sub: 'Products, prices, HSN & GST rates',
          Icon: Package,
          onPress: () => navigation.navigate('MaterialsTab'),
        },
        {
          title: 'Categories',
          sub: 'Organize the materials you sell',
          Icon: Tags,
          onPress: () => navigation.navigate('Categories'),
        },
        {
          title: 'Unit master',
          sub: 'Piece, Meter, Feet, Roll, Kg & custom',
          Icon: Ruler,
          onPress: () => navigation.navigate('Units'),
        },
      ],
    },
    {
      label: 'DOCUMENTS & TAX',
      items: [
        {
          title: 'New quotation',
          sub: 'Create a draft quotation with PDF',
          Icon: FilePlus2,
          onPress: () => navigation.navigate('NewQuotation'),
        },
        {
          title: 'Quotation history',
          sub: 'Search & download saved quotations',
          Icon: FileText,
          onPress: () => navigation.navigate('QuotationsTab'),
        },
        {
          title: 'New invoice',
          sub: 'Issue a GST or non-GST tax invoice',
          Icon: FilePlus2,
          onPress: () => navigation.navigate('NewInvoice'),
        },
        {
          title: 'Invoice history',
          sub: 'View issued bills & PDFs',
          Icon: Boxes,
          onPress: () => navigation.navigate('InvoicesTab'),
        },
        {
          title: 'GST reports',
          sub: 'Output tax totals, rates & CSV export',
          Icon: Settings2,
          onPress: () => navigation.navigate('GstReports'),
        },
      ],
    },
    {
      label: 'PREFERENCES',
      items: [
        {
          title: 'Shop profile',
          sub: 'Logo, GSTIN, address, bank & UPI details',
          Icon: Store,
          onPress: () => navigation.navigate('ShopProfile'),
        },
      ],
    },
  ];

  const roleLabel = String(user?.role || 'owner').toUpperCase();

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader title="Workspace" subtitle={user?.shopName || 'Shop menu'} />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.profileCard,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={[styles.avatar, { backgroundColor: colors.greenPale }]}>
            <Text style={[styles.avatarText, { color: colors.greenText }]}>
              {(user?.name || 'O').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={styles.profileCopy}>
            <Text style={[styles.userName, { color: colors.inkStrong }]}>
              {user?.name || 'Shop Owner'}
            </Text>
            <Text style={[styles.userEmail, { color: colors.muted }]}>
              {user?.username ? `@${user.username}` : ''}
              {user?.username && user?.email ? ' · ' : ''}
              {user?.email || ''}
            </Text>
            <View style={styles.roleRow}>
              <ShieldCheck size={13} color={colors.greenText} />
              <Text style={[styles.roleText, { color: colors.greenText }]}>
                {user?.shopName || 'Shop'} · {roleLabel}
              </Text>
              {user?.userCode ? (
                <View style={[styles.codePill, { backgroundColor: colors.greenPale, borderColor: colors.greenPaleBorder }]}>
                  <Text style={[styles.codePillText, { color: colors.greenText }]}>
                    {user.userCode}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <Text style={[styles.groupLabel, { color: colors.muted }]}>
            APPEARANCE
          </Text>
          <View style={styles.padH}>
            <ThemeModeBar variant="segmented" />
          </View>
        </View>

        {groups.map((group) => (
          <View
            key={group.label}
            style={[
              styles.panel,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            <Text style={[styles.groupLabel, { color: colors.muted }]}>
              {group.label}
            </Text>
            {group.items.map(({ title, sub, Icon, onPress }, idx) => (
              <Pressable
                key={title}
                onPress={onPress}
                style={({ pressed }) => [
                  styles.row,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.lineSoft },
                  pressed && { backgroundColor: colors.surfaceHover },
                ]}
              >
                <View style={[styles.rowIcon, { backgroundColor: colors.greenPale }]}>
                  <Icon size={17} color={colors.greenText} />
                </View>
                <View style={styles.rowCopy}>
                  <Text style={[styles.rowTitle, { color: colors.inkStrong }]}>
                    {title}
                  </Text>
                  <Text style={[styles.rowSub, { color: colors.muted }]}>
                    {sub}
                  </Text>
                </View>
                <ArrowRight size={16} color={colors.mutedSoft} />
              </Pressable>
            ))}
          </View>
        ))}

        <Pressable
          onPress={() => setServerModalOpen(true)}
          style={[
            styles.serverCard,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={[styles.rowIcon, { backgroundColor: colors.blueBg }]}>
            <Server size={17} color={colors.blueFg} />
          </View>
          <View style={styles.rowCopy}>
            <Text style={[styles.rowTitle, { color: colors.inkStrong }]}>
              Backend server URL
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.rowSub, { color: colors.muted }]}
            >
              {apiUrl}
            </Text>
          </View>
          <Text style={[styles.changeLink, { color: colors.greenText }]}>
            Change
          </Text>
        </Pressable>

        <Button
          title="Sign out"
          variant="danger"
          leftIcon={<LogOut size={16} color={colors.dangerFg} />}
          onPress={handleLogout}
          style={styles.logoutBtn}
        />

        <Text style={[styles.footerNote, { color: colors.mutedSoft }]}>
          WellFlow Mobile · Scoped strictly to your shop workspace
        </Text>
      </ScrollView>

      <ServerUrlModal
        visible={serverModalOpen}
        onClose={() => setServerModalOpen(false)}
        onSaved={(savedUrl) => setApiUrl(savedUrl)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    padding: 14,
    paddingBottom: 32,
    gap: 14,
  },
  profileCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '800',
  },
  profileCopy: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 16,
    fontWeight: '800',
  },
  userEmail: {
    fontSize: 12.5,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 3,
  },
  roleText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  codePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  codePillText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    paddingTop: 12,
    paddingBottom: 6,
    overflow: 'hidden',
  },
  groupLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    paddingHorizontal: 15,
    marginBottom: 8,
  },
  padH: {
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 1,
  },
  serverCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  changeLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  logoutBtn: {
    marginTop: 2,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 11.5,
    marginTop: 2,
  },
});
