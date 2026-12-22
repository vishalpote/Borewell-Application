import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { AppHeader, DocumentLineBuilder } from '../../shared/components';

export function NewQuotationScreen({ navigation }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <AppHeader
        title="Create quotation"
        subtitle="Build a customer-ready quotation"
        onBack={() => navigation.goBack()}
      />
      <DocumentLineBuilder
        mode="quotation"
        onCreated={(quotation) => {
          navigation.navigate('MainTabs', {
            screen: 'QuotationsTab',
            params: { createdNumber: quotation.quotationNumber },
          });
        }}
        onNavigateBack={() =>
          navigation.navigate('MainTabs', { screen: 'QuotationsTab' })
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
