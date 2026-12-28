import Constants from 'expo-constants';
import { useState } from 'react';
import { View } from 'react-native';
import { useSession } from '@/lib/session';
import { HalfHearts } from '@/ui/Heart';
import { Button, ErrorText, Field, messageOf, T } from '@/ui/kit';
import { Screen } from '@/ui/Screen';

export function SignIn() {
  const { signIn } = useSession();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signIn(code, name);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  return (
    <Screen moon>
      <View style={{ flex: 1, justifyContent: 'center', gap: 18, paddingVertical: 40 }}>
        <HalfHearts size={72} left right={false} joined={false} />
        <T kind="title" accessibilityRole="header">{Constants.expoConfig?.name}</T>
        <T>Burası iki kişilik. Sana verilen kodu yaz, gerisi nasip.</T>
        <Field label="Kod" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} placeholder="ABCDE-FGHJK" maxLength={14} />
        <Field label="Adın" value={name} onChangeText={setName} autoComplete="given-name" maxLength={30} placeholder="Telefon değiştiriyorsan boş bırak" />
        <ErrorText>{error}</ErrorText>
        <Button label="Gir" onPress={() => void submit()} busy={busy} disabled={code.trim().length < 10} />
      </View>
    </Screen>
  );
}
