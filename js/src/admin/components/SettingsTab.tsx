import app from 'flarum/admin/app';
import type AdminPage from 'flarum/admin/components/AdminPage';
import SettingsSection from 'flarum/admin/components/SettingsSection';
import Component from 'flarum/common/Component';
import type { ComponentAttrs } from 'flarum/common/Component';
import Button from 'flarum/common/components/Button';
import Form from 'flarum/common/components/Form';
import Icon from 'flarum/common/components/Icon';

import { count, trans } from '../format';
import type { CleanupResult, IpDataset } from '../types';

/** Every setting key is prefixed with the extension id, as `Extend\Settings` declares them. */
const SETTING = 'huseyinfiliz-language-detection.';

export interface SettingsTabAttrs extends ComponentAttrs {
  /**
   * The page these fields belong to. `buildSettingComponent()`, `submitButton()` and the streams
   * behind them all live on `AdminPage`, and a tab that built its own would not be saved by the
   * page's save button.
   */
  page: AdminPage;

  /**
   * Renders the native Flarum 2.1 extension settings reset button.
   */
  resetButton: () => Mithril.Children;

  /**
   * Invoked after a manual cleanup deletes rows so dashboard counts stay fresh.
   */
  onCleanup?: () => void;
}

/**
 * The five settings grouped into native Flarum 2.1 sections, plus manual data maintenance.
 *
 * Nothing here reads or writes a setting directly: `buildSettingComponent()` binds each field to the
 * stream `AdminPage.setting()` owns, which is what `submitButton()` submits.
 */
export default class SettingsTab extends Component<SettingsTabAttrs> {
  /** True while the cleanup request is in flight, so the button cannot be pressed twice. */
  deleting = false;

  /** The last cleanup's outcome, or false when it failed. Null before anything has been pressed. */
  outcome: CleanupResult | false | null = null;

  view() {
    const page = this.attrs.page;

    return (
      <div className="LanguageDetection-sections">
        <Form className="AdminPage-settingsForm AdminPage-settingsForm--sectioned">
          <SettingsSection
            id="huseyinfiliz-language-detection-section-detection"
            label={trans('settings.section_detection_title')}
            description={trans('settings.section_detection_description')}
            icon="fas fa-language"
          >
            {page.buildSettingComponent({
              type: 'select',
              setting: SETTING + 'detection_order',
              label: trans('settings.detection_order_label'),
              help: trans('settings.detection_order_help'),
              options: {
                browser_ip: trans('settings.detection_order_browser_ip'),
                ip_browser: trans('settings.detection_order_ip_browser'),
              },
              default: 'browser_ip',
            })}
            {page.buildSettingComponent({
              type: 'select',
              setting: SETTING + 'default_locale',
              label: trans('settings.default_locale_label'),
              help: trans('settings.default_locale_help'),
              options: this.localeOptions(),
              default: '',
            })}
            {this.ipNotice()}
          </SettingsSection>

          <SettingsSection
            id="huseyinfiliz-language-detection-section-analytics"
            label={trans('settings.section_analytics_title')}
            description={trans('settings.section_analytics_description')}
            icon="fas fa-chart-bar"
          >
            {page.buildSettingComponent({
              type: 'bool',
              setting: SETTING + 'enable_analytics',
              label: trans('settings.enable_analytics_label'),
              help: trans('settings.enable_analytics_help'),
            })}
            {page.buildSettingComponent({
              type: 'bool',
              setting: SETTING + 'ignore_bots',
              label: trans('settings.ignore_bots_label'),
              help: trans('settings.ignore_bots_help'),
            })}
            {page.buildSettingComponent({
              type: 'select',
              setting: SETTING + 'retention_days',
              label: trans('settings.retention_days_label'),
              help: trans('settings.retention_days_help'),
              options: {
                0: trans('settings.retention_days_never'),
                30: trans('settings.retention_days_30'),
                90: trans('settings.retention_days_90'),
                180: trans('settings.retention_days_180'),
                365: trans('settings.retention_days_365'),
              },
              default: '90',
            })}
          </SettingsSection>

          <div className="Form-group Form-controls">
            {page.submitButton()}
            {this.attrs.resetButton()}
          </div>
        </Form>

        {this.cleanup()}
      </div>
    );
  }

  /**
   * Deleting the old rows now, rather than waiting for the scheduled command.
   *
   * Kept in a separate section outside the form on purpose: it is not a setting, it takes effect
   * immediately, and it cannot be undone. It deletes by the *saved* retention period, not by
   * whatever the select above is showing, which is why the description says so.
   */
  cleanup(): Mithril.Children {
    return (
      <SettingsSection
        id="huseyinfiliz-language-detection-section-cleanup"
        label={trans('cleanup.section_title')}
        description={trans('cleanup.button_help')}
        icon="fas fa-trash-alt"
      >
        <div className="LanguageDetection-cleanup">
          <Button className="Button Button--danger" icon="fas fa-trash" loading={this.deleting} onclick={() => this.delete()}>
            {trans('cleanup.button')}
          </Button>
          <div role="status" aria-live="polite">
            {this.outcomeMessage()}
          </div>
        </div>
      </SettingsSection>
    );
  }

  /**
   * What the last run did, in the three outcomes `Api\CleanupController` distinguishes plus the
   * failure. Retention being switched off is reported rather than shown as "nothing was deleted".
   */
  outcomeMessage(): Mithril.Children {
    if (this.outcome === null) return null;

    if (this.outcome === false) return <p className="helpText LanguageDetection-cleanup-failed">{trans('cleanup.failed')}</p>;

    if (this.outcome.days === null) return <p className="helpText">{trans('cleanup.retention_disabled')}</p>;

    if (this.outcome.deleted === 0) return <p className="helpText">{trans('cleanup.nothing_to_delete')}</p>;

    return <p className="helpText">{trans('cleanup.deleted', { count: count(this.outcome.deleted), days: this.outcome.days })}</p>;
  }

  async delete() {
    if (this.deleting) return;

    const confirmed = await app.confirm({
      title: trans('cleanup.confirm_title'),
      message: trans('cleanup.confirm'),
      confirmText: trans('cleanup.button'),
      danger: true,
    });

    if (!confirmed) return;

    this.deleting = true;
    this.outcome = null;
    m.redraw();

    app
      .request<CleanupResult>({
        method: 'POST',
        url: app.forum.attribute<string>('apiUrl') + '/language-detection/cleanup',
      })
      .then((result) => {
        this.outcome = result;
        this.deleting = false;
        if (result.deleted > 0) {
          this.attrs.onCleanup?.();
        }
        m.redraw();
      })
      .catch(() => {
        // `app.request` has already reported the error; this takes the button out of its loading
        // state and says, where the result would have been, that nothing was deleted.
        this.outcome = false;
        this.deleting = false;
        m.redraw();
      });
  }

  /**
   * The installed language packs, with the forum default first.
   *
   * `app.data.locales` is populated by core's own frontend payload, so there is no extender behind it.
   * The code is shown alongside the name because two packs can carry the same title.
   */
  localeOptions(): Record<string, Mithril.Children> {
    const options: Record<string, Mithril.Children> = {
      '': trans('settings.default_locale_forum_default'),
    };

    Object.keys(app.data.locales).forEach((code) => {
      options[code] = app.data.locales[code] + ' (' + code + ')';
    });

    return options;
  }

  /**
   * Where the IP country data came from, in the three states `Content\AdminPayload` distinguishes.
   *
   * Only a missing dataset means the lookup is inactive. A dataset that recorded no build date is
   * installed and working, so saying otherwise would be untrue -- there is just nothing to date it
   * with, and so nothing is said.
   */
  ipNotice(): Mithril.Children {
    const dataset = this.dataset();

    if (dataset === null) {
      return (
        <div className="LanguageDetection-callout LanguageDetection-callout--warning">
          <Icon name="fas fa-exclamation-triangle" />
          <p>{trans('ip_data.notice_unavailable')}</p>
        </div>
      );
    }

    if (dataset.date === null) return null;

    return (
      <div className="LanguageDetection-callout">
        <Icon name="fas fa-database" />
        <p>{trans('ip_data.notice', { date: dataset.date })}</p>
      </div>
    );
  }

  /**
   * `ApplicationData` ends in an `unknown` index signature, so the payload is asserted here and
   * nowhere else.
   */
  dataset(): IpDataset | null {
    const payload = app.data[SETTING + 'ipData'] as IpDataset | null | undefined;

    return payload ?? null;
  }
}
