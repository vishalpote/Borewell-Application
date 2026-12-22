import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { AppHeader, DocumentLineBuilder } from '../../shared/components';

export function NewInvoiceScreen({ navigation }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader
        title="Issue invoice"
        subtitle="Create a customer invoice with configured GST"
        onBack={() => navigation.goBack()}
      />
      <DocumentLineBuilder
        mode="invoice"
        onCreated={(invoice) => {
          navigation.navigate('MainTabs', {
            screen: 'InvoicesTab',
            params: { createdNumber: invoice.invoiceNumber },
          });
        }}
        onNavigateBack={() =>
          navigation.navigate('MainTabs', { screen: 'InvoicesTab' })
        }
        onNavigateToMaterials={() =>
          navigation.navigate('MainTabs', { screen: 'MaterialsTab' })
        }
        onNavigateToShop={() => navigation.navigate('ShopProfile')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
