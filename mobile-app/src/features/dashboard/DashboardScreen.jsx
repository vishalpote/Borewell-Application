import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRight,
  Boxes,
  CirclePlus,
  FilePlus2,
  FileText,
  Package,
  Ruler,
  Sparkles,
  Tags,
} from 'lucide-react-native';
import http, { getErrorMessage } from '../../shared/api/httpClient';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { formatINR, getGreeting } from '../../shared/utils/formatters';
import {
  AppHeader,
  BannerMessage,
  Button,
  EmptyState,
  LoadingState,
  StatusPill,
} from '../../shared/components';

export function DashboardScreen({ user, navigation }) {
  const { colors } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await http.get('/dashboard');
      setData(response.data);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Could not load your shop summary. Pull down to retry.',
        ),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const summary = data?.summary;
  const firstName = (user?.name || 'Owner').split(' ')[0];

  const stats = [
    {
      label: 'Active materials',
      value: summary?.activeMaterials ?? '—',
      meta: 'Ready to quote',
      Icon: Package,
      bg: colors.greenPale,
      fg: colors.greenText,
      onPress: () => navigation.navigate('MaterialsTab'),
    },
    {
      label: 'Categories',
      value: summary?.categories ?? '—',
      meta: 'Product groups',
      Icon: Tags,
      bg: colors.blueBg,
      fg: colors.blueFg,
      onPress: () => navigation.navigate('Categories'),
    },
    {
      label: 'Units',
      value: summary?.units ?? '—',
      meta: 'Available measures',
      Icon: Ruler,
      bg: colors.amberBg,
      fg: colors.amberFg,
      onPress: () => navigation.navigate('Units'),
    },
    {
      label: 'Total materials',
      value: summary?.materials ?? '—',
      meta: 'Including inactive',
      Icon: Boxes,
      bg: colors.violetBg,
      fg: colors.violetFg,
      onPress: () => navigation.navigate('MaterialsTab'),
    },
  ];

  const quickActions = [
    {
      title: 'New quotation',
      sub: 'Add customer details and materials',
      Icon: FilePlus2,
      bg: colors.greenPale,
      fg: colors.greenText,
      onPress: () => navigation.navigate('NewQuotation'),
    },
    {
      title: 'Issue invoice',
      sub: 'Create a GST or non-GST tax invoice',
      Icon: FileText,
      bg: colors.greenPale,
      fg: colors.greenText,
      onPress: () => navigation.navigate('NewInvoice'),
    },
    {
      title: 'Manage materials',
      sub: 'Update prices, HSN, and GST rates',
      Icon: Package,
      bg: colors.blueBg,
      fg: colors.blueFg,
      onPress: () => navigation.navigate('MaterialsTab'),
    },
    {
      title: 'GST reports',
      sub: 'Output tax totals and CSV register',
      Icon: Tags,
      bg: colors.amberBg,
      fg: colors.amberFg,
      onPress: () => navigation.navigate('GstReports'),
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader showBrand />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboard(true)}
            tintColor={colors.green}
            colors={[colors.green]}
          />
        }
      >
        <View
          style={[
            styles.welcomeBanner,
            {
              backgroundColor: colors.bannerBg,
              borderColor: colors.bannerBorder,
            },
          ]}
        >
          <View style={styles.kickerRow}>
            <Sparkles size={13} color={colors.bannerEm} />
            <Text style={[styles.bannerKicker, { color: colors.bannerEm }]}>
              {user?.shopName ? user.shopName.toUpperCase() : 'YOUR BUSINESS, AT A GLANCE'}
            </Text>
            {user?.userCode ? (
              <View
                style={[
                  styles.codeBadge,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.greenPaleBorder,
                  },
                ]}
              >
                <Text style={[styles.codeBadgeText, { color: colors.greenText }]}>
                  CODE: {user.userCode}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[styles.bannerTitle, { color: colors.bannerTitle }]}>
            {getGreeting()}, <Text style={{ color: colors.bannerEm }}>{firstName}.</Text>
          </Text>
          <Text style={[styles.bannerCopy, { color: colors.bannerCopy }]}>
            Your shop workspace is ready. Prepare a customer quotation or issue a GST invoice in moments.
          </Text>
          <View style={styles.bannerActions}>
            <Button
              title="Create quotation"
              size="sm"
              rightIcon={<ArrowRight size={15} color="#ffffff" />}
              onPress={() => navigation.navigate('NewQuotation')}
            />
            <Button
              title="New invoice"
              variant="quiet"
              size="sm"
              onPress={() => navigation.navigate('NewInvoice')}
            />
          </View>
        </View>

        {error ? (
          <BannerMessage
            type="error"
            message={error}
            onRetry={() => loadDashboard(false)}
          />
        ) : null}

        <View style={styles.sectionHead}>
          <View>
            <Text style={[styles.sectionKicker, { color: colors.muted }]}>
              YOUR SHOP AT A GLANCE
            </Text>
            <Text style={[styles.sectionTitle, { color: colors.inkStrong }]}>
              Business overview
            </Text>
          </View>
          <View style={styles.liveTag}>
            <View style={[styles.liveDot, { backgroundColor: colors.green }]} />
            <Text style={[styles.liveText, { color: colors.muted }]}>LIVE</Text>
          </View>
        </View>

        <View style={styles.statGrid}>
          {stats.map(({ label, value, meta, Icon, bg, fg, onPress }) => (
            <Pressable
              key={label}
              onPress={onPress}
              style={[
                styles.statCard,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <View style={[styles.statIcon, { backgroundColor: bg }]}>
                <Icon size={17} color={fg} />
              </View>
              <Text style={[styles.statValue, { color: colors.inkStrong }]}>
                {value}
              </Text>
              <Text style={[styles.statLabel, { color: colors.inkSoft }]}>
                {label}
              </Text>
              <Text style={[styles.statMeta, { color: colors.muted }]}>
                {meta}
              </Text>
            </Pressable>
          ))}
        </View>

        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.panelHead}>
            <View>
              <Text style={[styles.sectionKicker, { color: colors.muted }]}>
                KEEP THINGS MOVING
              </Text>
              <Text style={[styles.panelTitle, { color: colors.inkStrong }]}>
                Quick actions
              </Text>
            </View>
          </View>
          {quickActions.map(({ title, sub, Icon, bg, fg, onPress }, idx) => (
            <Pressable
              key={title}
              onPress={onPress}
              style={({ pressed }) => [
                styles.quickRow,
                idx > 0 && { borderTopWidth: 1, borderTopColor: colors.lineSoft },
                pressed && { backgroundColor: colors.surfaceHover },
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: bg }]}>
                <Icon size={17} color={fg} />
              </View>
              <View style={styles.quickCopy}>
                <Text style={[styles.quickTitle, { color: colors.inkStrong }]}>
                  {title}
                </Text>
                <Text style={[styles.quickSub, { color: colors.muted }]}>
                  {sub}
                </Text>
              </View>
              <ArrowRight size={16} color={colors.mutedSoft} />
            </Pressable>
          ))}
        </View>

        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.panelHead}>
            <View>
              <Text style={[styles.sectionKicker, { color: colors.muted }]}>
                JUST ADDED
              </Text>
              <Text style={[styles.panelTitle, { color: colors.inkStrong }]}>
                Recent materials
              </Text>
            </View>
            <Pressable
              onPress={() => navigation.navigate('MaterialsTab')}
              style={styles.viewAllBtn}
            >
              <Text style={[styles.viewAllText, { color: colors.greenText }]}>
                View all
              </Text>
              <ArrowRight size={14} color={colors.greenText} />
            </Pressable>
          </View>

          {loading && !data ? (
            <LoadingState message="Loading your catalogue…" />
          ) : !data?.recentMaterials?.length ? (
            <EmptyState
              icon={<Package size={22} color={colors.greenText} />}
              title="Your materials start here"
              subtitle="Add the products you sell to quickly build quotations and invoices."
              actionLabel="Add first material"
              actionIcon={<CirclePlus size={15} color="#ffffff" />}
              onAction={() => navigation.navigate('MaterialsTab')}
            />
          ) : (
            <View style={styles.recentList}>
              {data.recentMaterials.map((item, idx) => (
                <Pressable
                  key={item.id}
                  onPress={() => navigation.navigate('MaterialsTab')}
                  style={[
                    styles.recentRow,
                    idx > 0 && [styles.rowBorder, { borderTopColor: colors.lineSoft }],
                  ]}
                >
                  <View
                    style={[styles.thumb, { backgroundColor: colors.greenPale }]}
                  >
                    <Text style={[styles.thumbText, { color: colors.greenText }]}>
                      {item.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.recentCopy}>
                    <Text
                      numberOfLines={1}
                      style={[styles.recentName, { color: colors.inkStrong }]}
                    >
                      {item.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.recentMeta, { color: colors.muted }]}
                    >
                      {item.Category?.name || 'Uncategorized'} ·{' '}
                      {item.brand || item.type}
                    </Text>
                  </View>
                  <View style={styles.recentRight}>
                    <Text style={[styles.recentPrice, { color: colors.inkStrong }]}>
                      {formatINR(item.sellingPrice, 0)}
                    </Text>
                    <StatusPill status={item.active ? 'active' : 'inactive'} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 24,
    gap: 16,
  },
  welcomeBanner: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  codeBadge: {
    marginLeft: 'auto',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  codeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  bannerKicker: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  bannerTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  bannerCopy: {
    fontSize: 13,
    lineHeight: 19,
  },
  bannerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: -4,
  },
  sectionKicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 2,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  liveText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.4%',
    flexGrow: 1,
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  statMeta: {
    fontSize: 11.5,
  },
  panel: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 15,
    paddingBottom: 10,
  },
  panelTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '600',
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCopy: {
    flex: 1,
  },
  quickTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  quickSub: {
    fontSize: 12,
    marginTop: 1,
  },
  recentList: {
    paddingBottom: 4,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowBorder: {
    borderTopWidth: 1,
  },
  thumb: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbText: {
    fontSize: 14,
    fontWeight: '800',
  },
  recentCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  recentName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  recentMeta: {
    fontSize: 12,
  },
  recentRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  recentPrice: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
