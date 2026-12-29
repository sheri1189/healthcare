import {
  isCaregiverAlertData,
  registerCaregiverPush,
  storedPushToken,
  unregisterCaregiverPush,
  usePushStatus,
  type PushDeps,
} from '../pushRegistration';

const makeDeps = (overrides: Partial<PushDeps> = {}): PushDeps => ({
  loadNotifications: async () =>
    ({
      getPermissionsAsync: async () => ({ granted: true }),
      requestPermissionsAsync: async () => ({ granted: true }),
      getExpoPushTokenAsync: async () => ({ data: 'ExponentPushToken[test]' }),
    }) as never,
  projectId: async () => 'project-1',
  platform: 'android',
  post: jest.fn(async () => undefined),
  remove: jest.fn(async () => undefined),
  ...overrides,
});

beforeEach(() => {
  usePushStatus.setState({ status: 'unknown' });
  globalThis.localStorage.clear();
});

describe('registerCaregiverPush', () => {
  it('skips registration without caregiver alerts consent', async () => {
    const deps = makeDeps();
    await expect(registerCaregiverPush(false, deps)).resolves.toBe('consent_missing');
    expect(deps.post).not.toHaveBeenCalled();
  });

  it('posts the Expo token when permission and project id are present', async () => {
    const deps = makeDeps();
    await expect(registerCaregiverPush(true, deps)).resolves.toBe('enabled');
    expect(deps.post).toHaveBeenCalledWith('/me/push-tokens', {
      token: 'ExponentPushToken[test]',
      platform: 'android',
    });
    expect(storedPushToken()).toBe('ExponentPushToken[test]');
    expect(usePushStatus.getState().status).toBe('enabled');
  });

  it('reports permission denied without posting', async () => {
    const deps = makeDeps({
      loadNotifications: async () =>
        ({
          getPermissionsAsync: async () => ({ granted: false }),
          requestPermissionsAsync: async () => ({ granted: false }),
          getExpoPushTokenAsync: jest.fn(),
        }) as never,
    });
    await expect(registerCaregiverPush(true, deps)).resolves.toBe('permission_denied');
    expect(deps.post).not.toHaveBeenCalled();
  });

  it('reports needs development build when project id is missing', async () => {
    const deps = makeDeps({ projectId: async () => null });
    await expect(registerCaregiverPush(true, deps)).resolves.toBe('needs_development_build');
    expect(deps.post).not.toHaveBeenCalled();
  });

  it('reports needs development build when token fetch fails as in Expo Go', async () => {
    const deps = makeDeps({
      loadNotifications: async () =>
        ({
          getPermissionsAsync: async () => ({ granted: true }),
          requestPermissionsAsync: async () => ({ granted: true }),
          getExpoPushTokenAsync: async () => {
            throw new Error('unavailable in Expo Go');
          },
        }) as never,
    });
    await expect(registerCaregiverPush(true, deps)).resolves.toBe('needs_development_build');
    expect(deps.post).not.toHaveBeenCalled();
  });

  it('fails gracefully when notifications module cannot load', async () => {
    const deps = makeDeps({ loadNotifications: async () => null });
    await expect(registerCaregiverPush(true, deps)).resolves.toBe('needs_development_build');
  });
});

describe('unregisterCaregiverPush', () => {
  it('deletes the stored token and clears it', async () => {
    const deps = makeDeps();
    await registerCaregiverPush(true, deps);
    await unregisterCaregiverPush(deps);
    expect(deps.remove).toHaveBeenCalledWith('/me/push-tokens', {
      token: 'ExponentPushToken[test]',
    });
    expect(storedPushToken()).toBeNull();
  });

  it('does nothing when no token is stored', async () => {
    const deps = makeDeps();
    await unregisterCaregiverPush(deps);
    expect(deps.remove).not.toHaveBeenCalled();
  });
});

describe('isCaregiverAlertData', () => {
  it('matches only caregiver alert payloads', () => {
    expect(isCaregiverAlertData({ type: 'caregiver_alert' })).toBe(true);
    expect(isCaregiverAlertData({ type: 'dose' })).toBe(false);
    expect(isCaregiverAlertData(null)).toBe(false);
    expect(isCaregiverAlertData('caregiver_alert')).toBe(false);
  });
});
