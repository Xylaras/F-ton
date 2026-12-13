import type { ReactNode } from 'react';
import { Pressable, Switch, Text, View, type ViewStyle } from 'react-native';

import { C, s } from './theme';

export function Button(props: { label: string; onPress: () => void; color?: string; style?: ViewStyle; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        s.btn,
        props.color ? { backgroundColor: props.color } : null,
        { opacity: props.disabled ? 0.4 : pressed ? 0.7 : 1 },
        props.style,
      ]}
    >
      <Text style={s.btnText}>{props.label}</Text>
    </Pressable>
  );
}

export function Toggle(props: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <View style={s.between}>
      <View style={{ flex: 1 }}>
        <Text style={s.text}>{props.label}</Text>
        {props.hint ? <Text style={s.muted}>{props.hint}</Text> : null}
      </View>
      <Switch value={props.value} onValueChange={props.onChange} trackColor={{ true: C.green, false: C.border }} />
    </View>
  );
}

export function Check(props: { ok: boolean; label: string; children?: ReactNode }) {
  return (
    <View style={s.between}>
      <Text style={[s.text, { flex: 1 }]}>
        {props.ok ? '✅' : '⬜'} {props.label}
      </Text>
      {props.children}
    </View>
  );
}

export function Pill(props: { label: string; color: string }) {
  return (
    <View style={{ backgroundColor: props.color, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ color: C.text, fontWeight: '700', fontSize: 13 }}>{props.label}</Text>
    </View>
  );
}

export function Header(props: { title: string; onBack?: () => void }) {
  return (
    <View style={s.between}>
      <Text style={s.title}>{props.title}</Text>
      {props.onBack ? <Button label="Voltar" onPress={props.onBack} style={{ paddingVertical: 8 }} /> : null}
    </View>
  );
}
