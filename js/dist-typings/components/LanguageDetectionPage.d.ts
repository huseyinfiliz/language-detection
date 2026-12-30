import ExtensionPage, { type ExtensionPageAttrs } from 'flarum/admin/components/ExtensionPage';
import type { TabItem } from 'flarum/common/components/Tabs';
import type ItemList from 'flarum/common/utils/ItemList';
import type { MissingPayload, StatisticsPayload } from '../types';
/**
 * The statistics dashboard and settings page, using Flarum 2.1's native ExtensionPage tabs.
 *
 * Both endpoints are fetched together and re-fetched together when the window changes, so the cards,
 * the tables and the chart always describe one instant. Fetching per tab would be cheaper and would
 * let a stale card sit above a fresh table.
 */
export default class LanguageDetectionPage extends ExtensionPage<ExtensionPageAttrs> {
    /** The window every figure on the page is drawn from. One of `WINDOWS`. */
    days: number;
    /**
     * Deliberately not `AdminPage.loading`, which `submitButton()` reads for its spinner: sharing it
     * would put the save button into a loading state every time somebody changed the window.
     */
    refreshing: boolean;
    failed: boolean;
    statistics: StatisticsPayload | null;
    missing: MissingPayload | null;
    oninit(vnode: Mithril.Vnode<ExtensionPageAttrs, this>): void;
    unsavedTabs(): Set<string>;
    pageTabItems(): ItemList<TabItem>;
    pageTabContent(tab: string, vnode: Mithril.VnodeDOM<ExtensionPageAttrs, this>): Mithril.Children;
    dashboardContent(tab: string): Mithril.Children;
    resetLanguageDetectionSettingsButton(): Mithril.Children;
    /**
     * Both endpoints, for the current window, as one operation.
     */
    refresh(): void;
    /**
     * Switches which window (7/30/90 days) every figure on the page is drawn from, re-fetching both
     * endpoints.
     */
    select(days: number): void;
    windowButton(days: number): Mithril.Children;
    /**
     * How many rows a tab holds, for the count pill beside its name. Null while nothing is loaded, and
     * for the two tabs that are not a list of anything.
     *
     * `languages` excludes the `''` row the same way `LanguagesTable` does: that row is filtered from
     * the table itself (see `LanguagesTable`'s docblock), and a badge reading 20 beside a table showing
     * 19 rows would look like a bug rather than the deliberate omission it is.
     */
    badge(tab: string): number | null;
    /**
     * Why the page is empty when collection has been switched off.
     *
     * Settings are strings and `'0'` is truthy in JavaScript, so this compares against `'1'` rather
     * than testing the value for truth.
     */
    analyticsNotice(): Mithril.Children;
    failure(): Mithril.Children;
}
