import Component from 'flarum/common/Component';
import type { ComponentAttrs } from 'flarum/common/Component';
import type { Summary } from '../types';
export interface StatsCardsAttrs extends ComponentAttrs {
    summary: Summary;
    /**
     * Switches the page to the given tab. Omitted in contexts with nowhere to send a click -- cards
     * then render as plain, unclickable figures instead of silently doing nothing on click.
     */
    onSelect?: (tab: string) => void;
}
interface CardSpec {
    field: keyof Summary;
    label: string;
    help: string;
    /** Whether this figure is a slice of the page-view total, and so worth a percentage. */
    share: boolean;
    /**
     * Which tab this card's figure is drawn from, if any. `requests`, `visitors` and `unstated` have
     * no tab of their own -- `unstated` in particular is deliberately not a click into `languages`,
     * because that table no longer carries an "unstated" row for it to land on (see `LanguagesTable`).
     */
    tab: string | null;
}
/**
 * The summary, one card per figure.
 *
 * Served, not served and no preference each carry their share of the total as well as their count.
 * A card whose figure comes from a table elsewhere on the page (languages, countries, served,
 * unserved) is also a button into that table.
 */
export default class StatsCards extends Component<StatsCardsAttrs> {
    view(): JSX.Element;
    card(card: CardSpec, summary: Summary): Mithril.Children;
}
export {};
