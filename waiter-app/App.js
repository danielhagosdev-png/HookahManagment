import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { connectSocket, disconnectSocket } from './src/socket';

import LoginScreen   from './src/screens/LoginScreen';
import HomeScreen    from './src/screens/HomeScreen';
import OrdersScreen  from './src/screens/OrdersScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SessionScreen from './src/screens/SessionScreen';
import BottomTabBar  from './src/components/BottomTabBar';

const Stack = createNativeStackNavigator();

function MainTabNavigator({ navigation }) {
  const [activeTab, setActiveTab] = useState('home');

  const renderTab = () => {
    switch (activeTab) {
      case 'home':    return <HomeScreen    navigation={navigation} />;
      case 'orders':  return <OrdersScreen  navigation={navigation} />;
      case 'session': return <OrdersScreen  navigation={navigation} />;
      case 'profile': return <ProfileScreen />;
      default:        return <HomeScreen    navigation={navigation} />;
    }
  };

  return (
    <View style={styles.flex}>
      <View style={styles.flex}>{renderTab()}</View>
      <BottomTabBar active={activeTab} onChange={setActiveTab} />
    </View>
  );
}

function RootNavigator() {
  const { user, token, loading } = useAuth();

  useEffect(() => {
    if (token && user) {
      connectSocket(token);
    } else {
      disconnectSocket();
    }
  }, [token, user]);

  if (loading) return null;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <>
            <Stack.Screen name="Main" component={MainTabNavigator} />
            <Stack.Screen
              name="Session"
              component={SessionScreen}
              options={{ animation: 'slide_from_bottom', presentation: 'modal', gestureEnabled: true }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" backgroundColor="#0d0d0d" />
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

export default App;

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#0d0d0d' },
});
