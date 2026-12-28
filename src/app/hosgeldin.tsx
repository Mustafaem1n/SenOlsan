import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Curtain } from '@/components/Curtain';
import { SceneView } from '@/components/SceneView';
import { Button, Display, Press } from '@/components/ui';
import { CHAPTERS, type Camera } from '@/data';
import { SCENES } from '@/scenes';
import { useProgress } from '@/state/progress';
import { color, font, STEPS } from '@/theme';

/** Karşılama, uygulamanın ritmini küçük bir denemeyle öğretir:
 *  perde açılır, minik bir karar verilir, gerçek görülür, yol seçilir. */
type Page = 'perde' | 'isinma' | 'gercek' | 'yol';

const STEP_TEXT = [
  'Kim olduğunu ve ne istediğini öğrenirsin.',
  'Üç kısa sahnede olay gözünün önüne gelir.',
  'Üç yoldan birini seçersin. Yanlış cevap yok.',
  'Perde açılır, gerçekte ne olduğunu görürsün.',
  'Cebine koyacağın bir düşünceyle çıkarsın.',
];

const WARM_CAM: Record<Page, Camera> = {
  perde: [195, 230, 1], isinma: [215, 300, 1.5], gercek: [250, 312, 2.3], yol: [195, 230, 1],
};

export default function Welcome() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { welcome } = useProgress();
  const [page, setPage] = useState<Page>('perde');
  const [looked, setLooked] = useState(true);
  const [closed, setClosed] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setClosed(false), 500);
    return () => clearTimeout(t);
  }, []);

  const answer = (look: boolean) => { setLooked(look); setPage('gercek'); };
  const sceneH = Math.round(height * 0.6);
  const top = page === 'perde' ? Math.min(0.56, 1 - 360 / height) : page === 'isinma' ? 0.44 : 0.24;
  const bottom = { paddingBottom: Math.max(insets.bottom, 12) + 12 };

  if (page === 'yol') {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={[styles.pad, bottom]}>
          <Display size={52} color={color.paper}>Nereden başlayalım?</Display>
          <Text style={[styles.body, { color: color.muted }]}>Birini seç, yol oradan başlasın. Ötekiler de hep açık kalacak.</Text>
          {CHAPTERS.map((c, i) => (
            <Animated.View key={c.id} entering={FadeInDown.delay(120 + i * 70).springify().mass(1).damping(15).stiffness(140)}>
              <Press onPress={() => welcome(c.stories[0].id)} style={[styles.chapter, { backgroundColor: c.color }]}>
                <Text style={styles.chapterName}>{c.name}</Text>
                <Text style={styles.chapterLine}>{c.line}</Text>
              </Press>
            </Animated.View>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style={page === 'perde' ? 'light' : 'dark'} />
      <SceneView
        scene={page === 'perde' ? SCENES.arkhipov : SCENES.warmup}
        key={page === 'perde' ? 'a' : 'b'}
        width={width} height={sceneH} visible={height * top} camera={WARM_CAM[page]} rise={!closed}
      />
      <View style={[styles.sheet, { top: height * top }]}>
        <ScrollView key={page} contentContainerStyle={styles.pad}>
          {page === 'perde' ? (
            <>
              <Animated.View entering={FadeInUp.delay(900).duration(500)}>
                <Display size={84} color={color.paper}>Sen Olsan</Display>
              </Animated.View>
              <Animated.Text entering={FadeInUp.delay(1150).duration(500)} style={[styles.body, styles.big]}>
                Gerçekten yaşanmış anlara gir, kararı sen ver. Kim olduğunu perde açılınca öğren.
              </Animated.Text>
            </>
          ) : page === 'isinma' ? (
            <Animated.View entering={FadeInDown.duration(450)} style={styles.stack}>
              <Text style={styles.small}>Küçük bir ısınma. 1928, Londra</Text>
              <Display size={44} color={color.paper}>Masandaki küf</Display>
              <Text style={styles.body}>
                Laboratuvarda çalışan bir doktorsun. Tatilden döndün. Unuttuğun kaplardan biri küflenmiş. Tuhaf olan şu: Küfün çevresinde hiç bakteri kalmamış.
              </Text>
              <Press onPress={() => answer(false)} style={styles.option}><Text style={styles.optionText}>Bozulmuş, çöpe at</Text></Press>
              <Press onPress={() => answer(true)} style={styles.option}><Text style={styles.optionText}>Bir dakika, yakından bak</Text></Press>
            </Animated.View>
          ) : (
            <View style={styles.stack}>
              <Animated.View entering={FadeIn.duration(500)} style={styles.stack}>
                <Text style={styles.small}>{looked ? 'O da yakından baktı. Sen şu kişiydin:' : 'O ise yakından baktı. Sen şu kişiydin:'}</Text>
                <Display size={48} color={color.gold}>Alexander Fleming</Display>
                <Text style={styles.body}>O küf, milyonlarca hayat kurtaran penisilinin yolunu açtı. Az önce ilk kararını verdin. Bütün hikâyeler aynı beş adımla ilerler:</Text>
              </Animated.View>
              {STEPS.map((name, i) => (
                <Animated.View key={name} entering={FadeInDown.delay(350 + i * 130).duration(380)} style={styles.step}>
                  <Text style={styles.stepName}>{name}</Text>
                  <Text style={styles.stepText}>{STEP_TEXT[i]}</Text>
                </Animated.View>
              ))}
            </View>
          )}
        </ScrollView>
        {page === 'isinma' ? null : (
          <View style={[styles.footer, bottom]}>
            <Button
              title={page === 'perde' ? 'Küçük bir denemeyle başla' : 'Yolu seç'}
              onPress={() => setPage(page === 'perde' ? 'isinma' : 'yol')} bg={color.gold} ink={color.night}
            />
          </View>
        )}
      </View>
      <Curtain closed={closed} startClosed />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.night },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: color.night, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  pad: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 12, gap: 14 },
  stack: { gap: 12 },
  footer: { paddingHorizontal: 24, paddingTop: 8 },
  body: { fontFamily: font.body, fontSize: 18, lineHeight: 26, color: color.paper },
  big: { fontSize: 20, lineHeight: 28 },
  small: { fontFamily: font.semi, fontSize: 17, lineHeight: 24, color: color.muted },
  option: { minHeight: 60, borderRadius: 10, borderWidth: 2.5, borderColor: color.gold, paddingHorizontal: 18, justifyContent: 'center' },
  optionText: { fontFamily: font.bold, fontSize: 19, color: color.paper },
  step: { flexDirection: 'row', gap: 14, alignItems: 'baseline' },
  stepName: { width: 70, fontFamily: font.display, fontSize: 26, lineHeight: 30, color: color.gold },
  stepText: { flex: 1, fontFamily: font.body, fontSize: 17, lineHeight: 24, color: color.paper },
  chapter: { borderRadius: 12, paddingHorizontal: 18, paddingVertical: 14, gap: 2 },
  chapterName: { fontFamily: font.display, fontSize: 32, lineHeight: 36, color: '#17131D' },
  chapterLine: { fontFamily: font.semi, fontSize: 16, lineHeight: 22, color: '#17131D' },
});
