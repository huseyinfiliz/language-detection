<?php

/*
 * This file is part of huseyinfiliz/language-detection.
 *
 * Copyright (c) 2026 Hüseyin Filiz.
 *
 * For the full copyright and license information, please view the LICENSE.md
 * file that was distributed with this source code.
 */

namespace HuseyinFiliz\LanguageDetection\Middleware;

use Flarum\Http\CookieFactory;
use Flarum\Http\RequestUtil;
use Flarum\Locale\LocaleManager;
use HuseyinFiliz\LanguageDetection\LanguageDetector;
use Illuminate\Support\Arr;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Server\MiddlewareInterface as Middleware;
use Psr\Http\Server\RequestHandlerInterface as Handler;

/**
 * Applies a guest's remembered or detected language to external API requests.
 *
 * Inserted immediately before core's `Http\Middleware\SetLocale` on the `api` stack so core keeps
 * final authority over authenticated users' saved preferences and guests' explicit `locale`
 * cookies. Never counts analytics and never writes cookies.
 */
class ApplyApiLocale implements Middleware
{
    public function __construct(
        protected LanguageDetector $detector,
        protected LocaleManager $locales,
        protected CookieFactory $cookies
    ) {
    }

    public function process(Request $request, Handler $handler): Response
    {
        // Internal sub-requests inherit the outer request's locale, matching core's SetLocale.
        if (RequestUtil::isInternal($request)) {
            return $handler->handle($request);
        }

        // Signed-in users keep their saved preference via core's SetLocale.
        if (RequestUtil::getActor($request)->exists) {
            return $handler->handle($request);
        }

        $cookies = $request->getCookieParams();
        $explicit = Arr::get($cookies, 'locale');

        if (is_string($explicit) && $this->locales->hasLocale($explicit)) {
            return $handler->handle($request);
        }

        $remembered = Arr::get($cookies, $this->cookies->getName(DetectLanguage::LOCALE_COOKIE));

        if (is_string($remembered) && $this->locales->hasLocale($remembered)) {
            $this->locales->setLocale($remembered);

            return $handler->handle($request);
        }

        $detected = $this->detector->detect($request);

        if ($detected !== null) {
            $this->locales->setLocale($detected);
        }

        return $handler->handle($request);
    }
}
