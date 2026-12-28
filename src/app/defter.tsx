import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SceneThumb } from '@/components/SceneView';
import { Button, Display, IconButton, Press } from '@/components/ui';
import { STORIES } from '@/data';
import { SCENES } from '@/scenes';
import { useProgress } from '@/state/progress';
import { color, font } from '@/theme';

export default function Notebook() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { done, reset } = useProgress();
  const [asking, setAsking] = useState(false);
  const played = STORIES.filter((s) => done[s.id] !== undefined);
  const same = played.filter((s) => done[s.id] === s.real).length;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <FlatList
        data={played}
        keyExtractor={(s) => s.id}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, paddingHorizontal: 16, gap: 14 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <IconButton name="back" label="Yola dön" onPress={() => router.back()} bg={color.nightSoft} ink={color.paper} />
            <Display size={56} color={color.paper}>Defterim</Display>
            <Text style={styles.lead}>
              {played.length === 0
                ? 'Burası henüz boş. Bir hikâyeyi bitirince dersi ve kararın buraya yazılır.'
                : `${played.length} karar verdin. ${same} tanesinde gerçekteki kişiyle aynı yolu seçtin. Farklı seçmek yanlış demek değil.`}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Press
            onPress={() => router.push({ pathname: '/hikaye/[id]', params: { id: item.id } })}
            label={`${item.person}, ${item.lesson}. Hikâyeye yeniden gir`}
            style={[styles.card, { backgroundColor: item.bg }]}
          >
            <View style={styles.head}>
              <SceneThumb scene={SCENES[item.id]} size={64} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.who, { color: item.ink }]}>{item.person}, {item.year}</Text>
                <Text style={[styles.choice, { color: item.ink }]}>Kararın: {item.options[done[item.id]].t}</Text>
              </View>
            </View>
            <Display size={32} color={item.ink}>{item.lesson}</Display>
            <Text style={[styles.ask, { color: item.ink }]}>{item.ask}</Text>
          </Press>
        )}
        ListFooterComponent={
          played.length === 0 ? undefined : asking ? (
            <View style={styles.reset}>
              <Text style={styles.lead}>Bütün kararların silinecek ve bu geri alınamaz.</Text>
              <Button title="Evet, hepsini sil" onPress={reset} bg={color.curtain} ink={color.paper} />
              <Button title="Vazgeç" onPress={() => setAsking(false)} bg={color.paper} ink={color.night} outline />
            </View>
          ) : (
            <Button title="Baştan başla" onPress={() => setAsking(true)} bg={color.muted} ink={color.night} outline style={{ marginTop: 16 }} />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.night },
  lead: { fontFamily: font.body, fontSize: 18, lineHeight: 26, color: color.muted },
  card: { borderRadius: 16, padding: 16, gap: 10 },
  head: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  who: { fontFamily: font.bold, fontSize: 19, lineHeight: 24 },
  choice: { fontFamily: font.body, fontSize: 16, lineHeight: 22 },
  ask: { fontFamily: font.body, fontSize: 18, lineHeight: 25 },
  reset: { gap: 12, marginTop: 16 },
});
