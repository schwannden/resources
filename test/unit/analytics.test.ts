import { describe, expect, it } from 'vitest';
import {
  ANALYTICS_CONSENT_KEY,
  buildGtagConfig,
  isAnalyticsConsent,
  parseGaId,
  sanitizePageLocation,
} from '../../src/lib/analytics';
import {
  hasPrivacySignal,
  initAnalyticsConsent,
  loadAnalytics,
} from '../../src/lib/analytics-client';

interface FakeOptions {
  gaId?: string;
  stored?: string | null;
  gpc?: boolean;
  dnt?: string;
  href?: string;
  referrer?: string;
}

function makeEnv(options: FakeOptions = {}) {
  const state: {
    storage: Map<string, string>;
    appended: Array<{ async?: boolean; src?: string }>;
    accept?: () => void;
    decline?: () => void;
    settingsClick?: () => void;
    keydown?: (event: { key: string }) => void;
    acceptFocused: number;
    settingsFocused: number;
  } = {
    storage: new Map(),
    appended: [],
    acceptFocused: 0,
    settingsFocused: 0,
  };
  if (options.stored !== null && options.stored !== undefined) {
    state.storage.set(ANALYTICS_CONSENT_KEY, options.stored);
  }

  const accept = {
    focus: () => {
      state.acceptFocused++;
    },
    addEventListener: (_type: string, listener: () => void) => {
      state.accept = listener;
    },
  };
  const decline = {
    addEventListener: (_type: string, listener: () => void) => {
      state.decline = listener;
    },
  };
  const settings = {
    hidden: true,
    focus: () => {
      state.settingsFocused++;
    },
    addEventListener: (_type: string, listener: () => void) => {
      state.settingsClick = listener;
    },
  };
  const banner = {
    hidden: true,
    dataset: { gaId: options.gaId ?? 'G-TEST1234' },
    querySelector: (selector: string) =>
      selector === '[data-analytics-accept]' ? accept : decline,
  };

  const doc = {
    title: 'Search',
    referrer: options.referrer ?? '',
    querySelector: (selector: string) =>
      selector === '[data-analytics-consent]'
        ? banner
        : selector === '[data-analytics-settings]'
          ? settings
          : null,
    createElement: () => ({}),
    addEventListener: (type: string, listener: (event: { key: string }) => void) => {
      if (type === 'keydown') state.keydown = listener;
    },
    head: { appendChild: (element: unknown) => state.appended.push(element as never) },
  } as unknown as Document;

  const win = {
    location: { href: options.href ?? 'https://site.test/en/search/?q=poetry#frag' },
    navigator: {
      globalPrivacyControl: options.gpc,
      doNotTrack: options.dnt,
    },
    localStorage: {
      getItem: (key: string) => state.storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        state.storage.set(key, value);
      },
    },
  } as unknown as Window;

  return { banner, settings, doc, win, state };
}

function dataLayerEntries(win: Window): unknown[][] {
  const dataLayer = (win as unknown as { dataLayer: unknown[] }).dataLayer;
  return dataLayer
    .filter((entry) => entry !== null && typeof entry === 'object' && 'length' in entry)
    .map((entry) => Array.from(entry as ArrayLike<unknown>));
}

describe('analytics helpers', () => {
  it('accepts only a trimmed GA4 measurement id', () => {
    expect(parseGaId('G-ABCDEF12')).toBe('G-ABCDEF12');
    expect(parseGaId('  G-TESTFIXTURE1  ')).toBe('G-TESTFIXTURE1');
    expect(parseGaId('G-abc123')).toBeNull();
    expect(parseGaId('UA-12345-1')).toBeNull();
    expect(parseGaId('G-AB')).toBeNull();
    expect(parseGaId('')).toBeNull();
    expect(parseGaId(undefined)).toBeNull();
  });

  it('strips query strings and fragments from reported locations', () => {
    expect(sanitizePageLocation('https://site.test/en/search/?q=secret#frag')).toBe(
      'https://site.test/en/search/',
    );
    expect(sanitizePageLocation('http://site.test/')).toBe('http://site.test/');
    expect(sanitizePageLocation('javascript:alert(1)')).toBeUndefined();
    expect(sanitizePageLocation('not a url')).toBeUndefined();
    expect(sanitizePageLocation('')).toBeUndefined();
    expect(sanitizePageLocation(undefined)).toBeUndefined();
  });

  it('disables Google signals and ad personalization with hardened cookies', () => {
    expect(buildGtagConfig()).toEqual({
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_flags: 'SameSite=Lax;Secure',
    });
    expect(isAnalyticsConsent('granted')).toBe(true);
    expect(isAnalyticsConsent('denied')).toBe(true);
    expect(isAnalyticsConsent('yes')).toBe(false);
    expect(isAnalyticsConsent(undefined)).toBe(false);
  });

  it('detects Global Privacy Control and Do Not Track', () => {
    expect(
      hasPrivacySignal({ navigator: { globalPrivacyControl: true } } as unknown as Window),
    ).toBe(true);
    expect(hasPrivacySignal({ navigator: { doNotTrack: '1' } } as unknown as Window)).toBe(true);
    expect(hasPrivacySignal({ navigator: { msDoNotTrack: 'yes' } } as unknown as Window)).toBe(
      true,
    );
    expect(hasPrivacySignal({ navigator: { doNotTrack: '0' } } as unknown as Window)).toBe(false);
    expect(hasPrivacySignal({ navigator: {} } as unknown as Window)).toBe(false);
  });

  it('loads gtag once with a single sanitized page_view', () => {
    const env = makeEnv({
      href: 'https://site.test/en/search/?q=secret#frag',
      referrer: 'https://ref.test/notes?token=abc#section',
    });
    loadAnalytics('G-TEST1234', env.win, env.doc);
    loadAnalytics('G-TEST1234', env.win, env.doc);

    expect(env.state.appended).toEqual([
      { async: true, src: 'https://www.googletagmanager.com/gtag/js?id=G-TEST1234' },
    ]);
    expect((env.win as unknown as { dataLayer: unknown[] }).dataLayer[0]).toEqual({
      site_page_location: 'https://site.test/en/search/',
      site_page_referrer: 'https://ref.test/notes',
    });
    const entries = dataLayerEntries(env.win);
    expect(entries).toHaveLength(3);
    expect(entries[0]?.[0]).toBe('js');
    expect(entries[0]?.[1]).toBeInstanceOf(Date);
    expect(entries[1]).toEqual([
      'config',
      'G-TEST1234',
      buildGtagConfig('https://site.test/en/search/', 'https://ref.test/notes'),
    ]);
    expect(entries[2]).toEqual([
      'event',
      'page_view',
      {
        page_title: 'Search',
        page_location: 'https://site.test/en/search/',
        page_referrer: 'https://ref.test/notes',
      },
    ]);
    expect((env.win as unknown as { __siteAnalyticsLoaded: boolean }).__siteAnalyticsLoaded).toBe(
      true,
    );
  });
});

describe('initAnalyticsConsent', () => {
  it('keeps the banner hidden and loads nothing before a decision', () => {
    const env = makeEnv();
    initAnalyticsConsent(env.doc, env.win);
    expect(env.banner.hidden).toBe(false);
    expect(env.settings.hidden).toBe(true);
    expect(env.state.appended).toEqual([]);
    expect(env.state.accept).toBeTypeOf('function');
    expect(env.state.decline).toBeTypeOf('function');
  });

  it('loads analytics when accepted and remembers the choice', () => {
    const env = makeEnv();
    initAnalyticsConsent(env.doc, env.win);
    env.state.accept?.();
    expect(env.banner.hidden).toBe(true);
    expect(env.settings.hidden).toBe(false);
    expect(env.state.storage.get(ANALYTICS_CONSENT_KEY)).toBe('granted');
    expect(env.state.appended).toHaveLength(1);
  });

  it('disables analytics when declined and never loads a script', () => {
    const env = makeEnv();
    initAnalyticsConsent(env.doc, env.win);
    env.state.decline?.();
    expect(env.banner.hidden).toBe(true);
    expect(env.settings.hidden).toBe(false);
    expect(env.state.storage.get(ANALYTICS_CONSENT_KEY)).toBe('denied');
    expect(env.state.appended).toEqual([]);
    expect((env.win as unknown as Record<string, unknown>)['ga-disable-G-TEST1234']).toBe(true);
  });

  it('reopens consent settings and applies a changed decision', () => {
    const env = makeEnv();
    initAnalyticsConsent(env.doc, env.win);
    env.state.decline?.();
    expect(env.settings.hidden).toBe(false);

    env.state.settingsClick?.();
    expect(env.banner.hidden).toBe(false);
    expect(env.settings.hidden).toBe(true);

    env.state.accept?.();
    expect(env.banner.hidden).toBe(true);
    expect(env.settings.hidden).toBe(false);
    expect(env.state.storage.get(ANALYTICS_CONSENT_KEY)).toBe('granted');
    expect(env.state.appended).toHaveLength(1);
    expect((env.win as unknown as Record<string, unknown>)['ga-disable-G-TEST1234']).toBe(false);

    env.state.settingsClick?.();
    env.state.decline?.();
    expect(env.state.storage.get(ANALYTICS_CONSENT_KEY)).toBe('denied');
    expect(env.state.appended).toHaveLength(1);
    expect((env.win as unknown as Record<string, unknown>)['ga-disable-G-TEST1234']).toBe(true);
  });

  it('dismisses a reopened notice on Escape while the first notice waits for a choice', () => {
    const env = makeEnv();
    initAnalyticsConsent(env.doc, env.win);
    env.state.keydown?.({ key: 'Escape' });
    expect(env.banner.hidden).toBe(false);

    env.state.decline?.();
    env.state.settingsClick?.();
    expect(env.banner.hidden).toBe(false);
    expect(env.state.acceptFocused).toBe(1);
    env.state.keydown?.({ key: 'Enter' });
    expect(env.banner.hidden).toBe(false);

    env.state.keydown?.({ key: 'Escape' });
    expect(env.banner.hidden).toBe(true);
    expect(env.settings.hidden).toBe(false);
    expect(env.state.settingsFocused).toBe(1);
    expect(env.state.storage.get(ANALYTICS_CONSENT_KEY)).toBe('denied');
    expect(env.state.appended).toEqual([]);
  });

  it('honours a stored decision on later page views', () => {
    const granted = makeEnv({ stored: 'granted' });
    initAnalyticsConsent(granted.doc, granted.win);
    expect(granted.banner.hidden).toBe(true);
    expect(granted.settings.hidden).toBe(false);
    expect(granted.state.appended).toHaveLength(1);

    const denied = makeEnv({ stored: 'denied' });
    initAnalyticsConsent(denied.doc, denied.win);
    expect(denied.banner.hidden).toBe(true);
    expect(denied.settings.hidden).toBe(false);
    expect(denied.state.appended).toEqual([]);
    expect((denied.win as unknown as Record<string, unknown>)['ga-disable-G-TEST1234']).toBe(true);
  });

  it('suppresses the banner and analytics for privacy signals', () => {
    for (const options of [{ gpc: true }, { dnt: '1' }]) {
      const env = makeEnv(options);
      initAnalyticsConsent(env.doc, env.win);
      expect(env.banner.hidden).toBe(true);
      expect(env.settings.hidden).toBe(true);
      expect(env.state.appended).toEqual([]);
      expect((env.win as unknown as Record<string, unknown>)['ga-disable-G-TEST1234']).toBe(true);
    }
  });

  it('does not load a stored grant when a privacy signal is present', () => {
    const env = makeEnv({ stored: 'granted', gpc: true });
    initAnalyticsConsent(env.doc, env.win);
    expect(env.banner.hidden).toBe(true);
    expect(env.settings.hidden).toBe(true);
    expect(env.state.appended).toEqual([]);
    expect((env.win as unknown as Record<string, unknown>)['ga-disable-G-TEST1234']).toBe(true);
  });

  it('ignores an invalid measurement id', () => {
    const env = makeEnv({ gaId: 'not-a-ga-id' });
    initAnalyticsConsent(env.doc, env.win);
    expect(env.banner.hidden).toBe(true);
    expect(env.settings.hidden).toBe(true);
    expect(env.state.appended).toEqual([]);
  });
});
