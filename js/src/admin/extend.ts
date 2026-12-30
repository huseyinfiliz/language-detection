import Extend from 'flarum/common/extenders';

import LanguageDetectionPage from './components/LanguageDetectionPage';

export default [new Extend.Admin().page(LanguageDetectionPage)];
