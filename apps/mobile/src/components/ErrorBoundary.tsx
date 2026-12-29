import { Component, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import i18n from '@/i18n';
import { spacing } from '@/theme/tokens';

type Props = { children: ReactNode };
type State = { failed: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.setState({ failed: true });
  }

  render() {
    if (!this.state.failed) {
      return this.props.children;
    }
    return (
      <View style={styles.container} accessibilityLiveRegion="assertive">
        <Text variant="heading" weight="semibold" accessibilityRole="header">
          {i18n.t('legal.errorTitle')}
        </Text>
        <Text tone="secondary">{i18n.t('legal.errorBody')}</Text>
        <Button label={i18n.t('legal.retry')} onPress={() => this.setState({ failed: false })} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
});
