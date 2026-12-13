import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';

import { node } from './src/mesh/node';
import { DebugScreen } from './src/ui/DebugScreen';
import { HelpAlertCard } from './src/ui/HelpAlertCard';
import { HomeScreen } from './src/ui/HomeScreen';
import { SetupScreen } from './src/ui/SetupScreen';
import { StatusScreen } from './src/ui/StatusScreen';
import { TriageScreen } from './src/ui/TriageScreen';
import { C } from './src/ui/theme';
import { useNode } from './src/ui/useNode';

type Screen = 'home' | 'setup' | 'triage' | 'status' | 'debug';

export default function App() {
  useKeepAwake(); // tela sempre acesa (app em primeiro plano)
  const snap = useNode();
  const [screen, setScreen] = useState<Screen>('home');

  useEffect(() => {
    void node.init();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'home') return false;
      setScreen('home');
      return true;
    });
    return () => sub.remove();
  }, [screen]);

  if (!snap.ready || !snap.identity) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const home = () => setScreen('home');
  let content;
  if (!snap.identity.setupDone || screen === 'setup') content = <SetupScreen onDone={home} />;
  else if (screen === 'triage') content = <TriageScreen onCancel={home} onSent={() => setScreen('status')} />;
  else if (screen === 'status') content = <StatusScreen onBack={home} />;
  else if (screen === 'debug') content = <DebugScreen onBack={home} />;
  else content = <HomeScreen go={setScreen} />;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: 36 }}>
      <HelpAlertCard />
      {content}
      <StatusBar style="light" />
    </View>
  );
}
