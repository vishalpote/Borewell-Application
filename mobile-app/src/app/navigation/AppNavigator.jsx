import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  Boxes,
  FileText,
  LayoutDashboard,
  Menu,
  Package,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { LoadingState } from '../../shared/components';
import { useAuth } from '../providers/AuthProvider';
import { AuthScreen } from '../../features/auth/AuthScreen';
import { DashboardScreen } from '../../features/dashboard/DashboardScreen';
import { MaterialsScreen } from '../../features/materials/MaterialsScreen';
import { CategoriesScreen } from '../../features/categories/CategoriesScreen';
import { UnitsScreen } from '../../features/units/UnitsScreen';
import { QuotationHistoryScreen } from '../../features/quotations/QuotationHistoryScreen';
import { NewQuotationScreen } from '../../features/quotations/NewQuotationScreen';
import { InvoiceHistoryScreen } from '../../features/invoices/InvoiceHistoryScreen';
import { NewInvoiceScreen } from '../../features/invoices/NewInvoiceScreen';
import { GstReportsScreen } from '../../features/gst/GstReportsScreen';
import { ShopProfileScreen } from '../../features/shop-profile/ShopProfileScreen';
import { MoreScreen } from '../../features/more/MoreScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function HomeTabIcon({ color, size }) {
  return <LayoutDashboard size={size - 2} color={color} />;
}
function MaterialsTabIcon({ color, size }) {
  return <Package size={size - 2} color={color} />;
}
function QuotationsTabIcon({ color, size }) {
  return <FileText size={size - 2} color={color} />;
}
function InvoicesTabIcon({ color, size }) {
  return <Boxes size={size - 2} color={color} />;
}
function MoreTabIcon({ color, size }) {
  return <Menu size={size - 2} color={color} />;
}

function DashboardRoute(props) {
  const { user } = useAuth();
  return <DashboardScreen {...props} user={user} />;
}

function MoreRoute(props) {
  const { user, signOut } = useAuth();
  return <MoreScreen {...props} user={user} onLogout={signOut} />;
}

function AuthRoute(props) {
  const { setUser } = useAuth();
  return <AuthScreen {...props} onAuthenticated={setUser} />;
}

function MainTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.greenText,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          height: 60 + Math.max(insets.bottom, 6),
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 6),
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={DashboardRoute}
        options={{
          title: 'Home',
          tabBarIcon: HomeTabIcon,
        }}
      />

      <Tab.Screen
        name="MaterialsTab"
        component={MaterialsScreen}
        options={{
          title: 'Materials',
          tabBarIcon: MaterialsTabIcon,
        }}
      />

      <Tab.Screen
        name="QuotationsTab"
        component={QuotationHistoryScreen}
        options={{
          title: 'Quotes',
          tabBarIcon: QuotationsTabIcon,
        }}
      />

      <Tab.Screen
        name="InvoicesTab"
        component={InvoiceHistoryScreen}
        options={{
          title: 'Invoices',
          tabBarIcon: InvoicesTabIcon,
        }}
      />

      <Tab.Screen
        name="MoreTab"
        component={MoreRoute}
        options={{
          title: 'More',
          tabBarIcon: MoreTabIcon,
        }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const { user, initializing } = useAuth();

  if (initializing) {
    return <LoadingState fullScreen message="Getting your workspace ready…" />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      {!user ? (
        <Stack.Screen name="Auth" component={AuthRoute} />
      ) : (
        <>
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="NewQuotation" component={NewQuotationScreen} />
          <Stack.Screen name="NewInvoice" component={NewInvoiceScreen} />
          <Stack.Screen name="Categories" component={CategoriesScreen} />
          <Stack.Screen name="Units" component={UnitsScreen} />
          <Stack.Screen name="GstReports" component={GstReportsScreen} />
          <Stack.Screen name="ShopProfile" component={ShopProfileScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}
