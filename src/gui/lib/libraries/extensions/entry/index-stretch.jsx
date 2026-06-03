/* eslint-disable import/no-unresolved */
import React from 'react';
import {FormattedMessage} from 'react-intl';

/**
 * This is an extension for Xcratch.
 */

import iconURL from './entry-icon.png';
import insetIconURL from './inset-icon.svg';

const translations =
{
    'en': {
        'colorx.entry.name': 'ColorX',
        'colorx.entry.description': 'Get color components (R/G/B/H/S/V/A) and compose colors from numerical values.'
    },
    'ja': {
        'colorx.entry.name': 'ColorX',
        'colorx.entry.description': '色の成分（R/G/B/H/S/V/A）を取得したり、数値から色を作ることができます。'
    },
    'ja-Hira': {
        'colorx.entry.name': 'ColorX',
        'colorx.entry.description': 'いろの せいぶん（R/G/B/H/S/V/A）を とったり、すうち から いろ を つくることが できます。'
    }
};

const entry = {
    name: (
        <FormattedMessage
            defaultMessage="ColorX"
            id="colorx.entry.name"
        />
    ),
    extensionId: 'colorx',
    extensionURL: null,
    collaborator: 'yokobond',
    iconURL: iconURL,
    insetIconURL: insetIconURL,
    description: (
        <FormattedMessage
            defaultMessage="Get color components (R/G/B/H/S/V/A) and compose colors from numerical values."
            description="Description for this extension"
            id="colorx.entry.description"
        />
    ),
    tags: [],
    featured: true,
    disabled: false,
    bluetoothRequired: false,
    internetConnectionRequired: false,
    helpLink: 'https://yokobond.github.io/xcx-colorx/',
    translationMap: translations
};

export default entry;
