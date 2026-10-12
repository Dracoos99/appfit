import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { formatNumber } from '@/i18n/format';
import { space } from '@/theme';

type Props = {
  servings: { id: string; label: string; amount: number }[];
  /** The amount typed now; null when it is not valid. */
  amount: number | null;
  unit: 'g' | 'ml';
  onSave: (label: string) => void;
  onRemove: (id: string) => void;
};

/** "Mi plato de almuerzo": the person's own servings of a food (docs/04, phase 6). */
export function SavedServings({ servings, amount, unit, onSave, onRemove }: Props) {
  const { t } = useTranslation();
  const [naming, setNaming] = useState(false);
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | undefined>();
  const amountText = (value: number) => `${formatNumber(value, 1)} ${unit}`;

  function save() {
    if (label.trim() === '') {
      setError(t('servings.nameError'));
      return;
    }
    onSave(label.trim());
    setNaming(false);
    setLabel('');
  }

  return (
    <View style={styles.block}>
      {servings.length > 0 ? (
        <View style={styles.block}>
          <AppText variant="label" tone="secondary">
            {t('servings.title')}
          </AppText>
          {servings.map((serving) => (
            <View key={serving.id} style={styles.row}>
              <AppText variant="body" tabular style={styles.flex}>
                {`${serving.label} · ${amountText(serving.amount)}`}
              </AppText>
              <View style={styles.remove}>
                <Button
                  variant="ghost"
                  label={t('servings.remove')}
                  accessibilityLabel={t('servings.removeLabel', { name: serving.label })}
                  onPress={() => onRemove(serving.id)}
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {naming && amount !== null ? (
        <View style={styles.block}>
          <TextField
            label={t('servings.name')}
            value={label}
            onChangeText={(value) => {
              setLabel(value);
              setError(undefined);
            }}
            autoFocus
            error={error}
          />
          <Button variant="secondary" label={t('servings.save')} onPress={save} />
        </View>
      ) : amount !== null ? (
        <Button
          variant="ghost"
          label={t('servings.saveAmount', { amount: amountText(amount) })}
          onPress={() => setNaming(true)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space[2],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  flex: {
    flex: 1,
  },
  remove: {
    minWidth: 88,
  },
});
