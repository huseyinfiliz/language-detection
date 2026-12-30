import app from 'flarum/admin/app';
import ExtensionPage, { type ExtensionPageAttrs } from 'flarum/admin/components/ExtensionPage';
import SettingsSection from 'flarum/admin/components/SettingsSection';
import Alert from 'flarum/common/components/Alert';
import Button from 'flarum/common/components/Button';
import Icon from 'flarum/common/components/Icon';
import LoadingIndicator from 'flarum/common/components/LoadingIndicator';
import type { TabItem } from 'flarum/common/components/Tabs';
import extractText from 'flarum/common/utils/extractText';
import type ItemList from 'flarum/common/utils/ItemList';

import CountriesTable from './CountriesTable';
import LanguagesTable from './LanguagesTable';
import MissingLanguages from './MissingLanguages';
import SettingsTab from './SettingsTab';
import StatsCards from './StatsCards';
import TrendChart from './TrendChart';
import { trans } from '../format';
import { WINDOWS } from '../types';
import type { MissingPayload, StatisticsPayload } from '../types';

const SETTING_PREFIX = 'huseyinfiliz-language-detection.';

const DASHBOARD_TABS = new Set(['overview', 'languages', 'missing', 'countries']);

/**
 * A key per window, so the keys stay literal strings that can be grepped against `locale/en.yml`.
 */
const WINDOW_LABELS: Record<number, string> = {
  7: 'dashboard.window_7',
  30: 'dashboard.window_30',
  90: 'dashboard.window_90',
};

/**
 * The statistics dashboard and settings page, using Flarum 2.1's native ExtensionPage tabs.
 *
 * Both endpoints are fetched together and re-fetched together when the window changes, so the cards,
 * the tables and the chart always describe one instant. Fetching per tab would be cheaper and would
 * let a stale card sit above a fresh table.
 */
export default class LanguageDetectionPage extends ExtensionPage<ExtensionPageAttrs> {
  /** The window every figure on the page is drawn from. One of `WINDOWS`. */
  days = 30;

  /**
   * Deliberately not `AdminPage.loading`, which `submitButton()` reads for its spinner: sharing it
   * would put the save button into a loading state every time somebody changed the window.
   */
  refreshing = true;

  failed = false;

  statistics: StatisticsPayload | null = null;

  missing: MissingPayload | null = null;

  oninit(vnode: Mithril.Vnode<ExtensionPageAttrs, this>) {
    super.oninit(vnode);

    this.setting(SETTING_PREFIX + 'detection_order', 'browser_ip');
    this.setting(SETTING_PREFIX + 'default_locale', '');
    this.setting(SETTING_PREFIX + 'enable_analytics', '1');
    this.setting(SETTING_PREFIX + 'ignore_bots', '1');
    this.setting(SETTING_PREFIX + 'retention_days', '90');

    this.refresh();
  }

  unsavedTabs(): Set<string> {
    const result = super.unsavedTabs();
    const dirtyKeys = Object.keys(this.dirty()).filter(
      (key) => app.data.settings[key] !== undefined || this.settings[key]?.() !== this.initialValues.get(key)
    );

    if (dirtyKeys.some((key) => key.startsWith(SETTING_PREFIX))) {
      result.add('settings');
    }

    return result;
  }

  pageTabItems(): ItemList<TabItem> {
    const items = super.pageTabItems();
    const unsavedTabs = this.unsavedTabs();
    const unsavedLabel = extractText(app.translator.trans('core.admin.extension.unsaved_changes'));

    items.add(
      'overview',
      {
        id: 'overview',
        label: trans('dashboard.tab_overview'),
        icon: 'fas fa-chart-line',
      },
      100
    );
    items.add(
      'languages',
      {
        id: 'languages',
        label: trans('dashboard.tab_languages'),
        icon: 'fas fa-language',
        badge: this.badge('languages') || undefined,
      },
      90
    );
    items.add(
      'missing',
      {
        id: 'missing',
        label: trans('dashboard.tab_missing'),
        icon: 'fas fa-download',
        badge: this.badge('missing') || undefined,
      },
      80
    );
    items.add(
      'countries',
      {
        id: 'countries',
        label: trans('dashboard.tab_countries'),
        icon: 'fas fa-globe',
        badge: this.badge('countries') || undefined,
      },
      70
    );
    items.add(
      'settings',
      {
        id: 'settings',
        label: trans('dashboard.tab_settings'),
        icon: 'fas fa-cog',
        indicator: unsavedTabs.has('settings'),
        indicatorLabel: unsavedTabs.has('settings') ? unsavedLabel : undefined,
      },
      60
    );

    return items;
  }

  pageTabContent(tab: string, vnode: Mithril.VnodeDOM<ExtensionPageAttrs, this>): Mithril.Children {
    if (tab === 'settings') {
      return (
        <div className="ExtensionPage-settings LanguageDetectionPage">
          <SettingsTab page={this} resetButton={() => this.resetLanguageDetectionSettingsButton()} onCleanup={() => this.refresh()} />
        </div>
      );
    }

    if (!DASHBOARD_TABS.has(tab)) {
      return super.pageTabContent(tab, vnode);
    }

    return (
      <div className="ExtensionPage-settings LanguageDetectionPage">
        <div className="LanguageDetection-toolbar">
          <div className="LanguageDetection-windows" role="group" aria-label={extractText(trans('dashboard.window_label'))}>
            {WINDOWS.map((days) => this.windowButton(days))}
          </div>
        </div>
        <div className="LanguageDetection-sections">{this.dashboardContent(tab)}</div>
      </div>
    );
  }

  dashboardContent(tab: string): Mithril.Children {
    if (this.failed) {
      return <SettingsSection id="huseyinfiliz-language-detection-section-error">{this.failure()}</SettingsSection>;
    }

    // Bound to locals so the null checks below narrow something TypeScript cannot lose track of: the
    // overview branch calls a method between the check and the reads.
    const statistics = this.statistics;
    const missing = this.missing;

    if (this.refreshing || statistics === null || missing === null) {
      return (
        <SettingsSection id="huseyinfiliz-language-detection-section-loading">
          <div className="LanguageDetection-loading">
            <LoadingIndicator />
          </div>
        </SettingsSection>
      );
    }

    switch (tab) {
      case 'languages':
        return (
          <SettingsSection id="huseyinfiliz-language-detection-section-languages" label={trans('dashboard.languages_title')} icon="fas fa-language">
            <LanguagesTable languages={statistics.languages} />
          </SettingsSection>
        );

      case 'missing':
        return (
          <SettingsSection
            id="huseyinfiliz-language-detection-section-missing"
            label={trans('dashboard.missing_title')}
            description={trans('dashboard.missing_description')}
            icon="fas fa-download"
          >
            <MissingLanguages missing={missing.missing} />
          </SettingsSection>
        );

      case 'countries':
        return (
          <SettingsSection id="huseyinfiliz-language-detection-section-countries" label={trans('dashboard.countries_title')} icon="fas fa-globe">
            <CountriesTable countries={statistics.countries} />
          </SettingsSection>
        );

      default:
        return [
          this.analyticsNotice(),
          <SettingsSection id="huseyinfiliz-language-detection-section-summary" label={trans('dashboard.summary_title')} icon="fas fa-chart-pie">
            <StatsCards summary={statistics.summary} onSelect={(target: string) => this.changePageTab(target)} />
          </SettingsSection>,
          <SettingsSection id="huseyinfiliz-language-detection-section-trend" label={trans('dashboard.trend_title')} icon="fas fa-chart-line">
            <TrendChart trend={statistics.trend} />
          </SettingsSection>,
        ];
    }
  }

  resetLanguageDetectionSettingsButton(): Mithril.Children {
    const items = [
      { key: SETTING_PREFIX + 'detection_order', label: trans('settings.detection_order_label') },
      { key: SETTING_PREFIX + 'default_locale', label: trans('settings.default_locale_label') },
      { key: SETTING_PREFIX + 'enable_analytics', label: trans('settings.enable_analytics_label') },
      { key: SETTING_PREFIX + 'ignore_bots', label: trans('settings.ignore_bots_label') },
      { key: SETTING_PREFIX + 'retention_days', label: trans('settings.retention_days_label') },
    ];
    const title = extractText(
      app.translator.trans('core.admin.extension.reset_settings.title_extension', {
        extensionTitle: this.extension.extra['flarum-extension'].title,
      })
    );

    return this.resetButton(items, title, this.extension.id);
  }

  /**
   * Both endpoints, for the current window, as one operation.
   */
  refresh() {
    this.refreshing = true;
    this.failed = false;

    const url = app.forum.attribute<string>('apiUrl') + '/language-detection/';
    const params = { days: this.days };

    Promise.all([
      app.request<StatisticsPayload>({ method: 'GET', url: url + 'statistics', params }),
      app.request<MissingPayload>({ method: 'GET', url: url + 'missing', params }),
    ])
      .then(([statistics, missing]) => {
        this.statistics = statistics;
        this.missing = missing;
        this.refreshing = false;
        m.redraw();
      })
      .catch(() => {
        // `app.request` has already reported the error itself; this is what stops the page sitting on
        // a spinner for ever.
        this.failed = true;
        this.refreshing = false;
        m.redraw();
      });
  }

  /**
   * Switches which window (7/30/90 days) every figure on the page is drawn from, re-fetching both
   * endpoints.
   */
  select(days: number) {
    if (days === this.days) return;

    this.days = days;
    this.refresh();
  }

  windowButton(days: number): Mithril.Children {
    const active = this.days === days;

    return (
      <Button
        className={'Button' + (active ? ' active' : '')}
        aria-pressed={active ? 'true' : 'false'}
        disabled={this.refreshing}
        onclick={() => {
          this.select(days);
        }}
      >
        {trans(WINDOW_LABELS[days])}
      </Button>
    );
  }

  /**
   * How many rows a tab holds, for the count pill beside its name. Null while nothing is loaded, and
   * for the two tabs that are not a list of anything.
   *
   * `languages` excludes the `''` row the same way `LanguagesTable` does: that row is filtered from
   * the table itself (see `LanguagesTable`'s docblock), and a badge reading 20 beside a table showing
   * 19 rows would look like a bug rather than the deliberate omission it is.
   */
  badge(tab: string): number | null {
    if (this.statistics === null || this.missing === null) return null;

    if (tab === 'languages') return this.statistics.languages.filter((row) => row.locale !== '').length;
    if (tab === 'missing') return this.missing.missing.length;
    if (tab === 'countries') return this.statistics.countries.length;

    return null;
  }

  /**
   * Why the page is empty when collection has been switched off.
   *
   * Settings are strings and `'0'` is truthy in JavaScript, so this compares against `'1'` rather
   * than testing the value for truth.
   */
  analyticsNotice(): Mithril.Children {
    if (this.setting(SETTING_PREFIX + 'enable_analytics', '1')() === '1') return null;

    return (
      <Alert type="warning" dismissible={false}>
        {trans('dashboard.analytics_disabled')}
      </Alert>
    );
  }

  failure(): Mithril.Children {
    return (
      <div className="LanguageDetection-empty">
        <Icon name="fas fa-exclamation-triangle" />
        <p>{trans('dashboard.load_failed')}</p>
      </div>
    );
  }
}
