/*
 * Copyright 2023 Google LLC
 *
 * Permission is hereby granted, free of charge, to any person obtaining
 * a copy of this software and associated documentation files
 * (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge,
 * publish, distribute, sublicense, and/or sell copies of the Software,
 * and to permit persons to whom the Software is furnished to do so,
 * subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
 * IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
 * CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
 * TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
 * SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

import {getCompiledModel} from '../malloy/introspect';
import {exitWithError} from '../util';

export async function describeCommand(
  file: string,
  sourceName: string,
  options: {json?: true | undefined}
): Promise<void> {
  const model = await getCompiledModel(file);

  let explore;
  try {
    explore = model.getExploreByName(sourceName);
  } catch {
    const available = model.explores.map(e => e.name);
    exitWithError(
      `Source '${sourceName}' not found. Available sources: ${available.join(', ')}`
    );
  }

  const fields = explore.allFields;

  // Dimensions: atomic fields that are NOT calculations (raw columns + declared dimensions)
  const dimensions = fields
    .filter(f => f.isAtomicField() && !f.isCalculation())
    .map(f => f.name);

  // Measures: atomic fields that ARE calculations (aggregates like count(), sum())
  const measures = fields
    .filter(f => f.isAtomicField() && f.isCalculation())
    .map(f => f.name);

  const views = fields.filter(f => f.isQueryField()).map(f => ({name: f.name}));

  const joins = fields
    .filter(f => f.isExploreField())
    .map(f => f.name);

  const result = {
    source: sourceName,
    dimensions,
    measures,
    views,
    joins,
  };

  if (options.json) {
    console.log(JSON.stringify(result));
  } else {
    console.log(`Source: ${sourceName}`);
    console.log(`\nDimensions (${dimensions.length}):`);
    for (const d of dimensions) console.log(`  ${d}`);
    console.log(`\nMeasures (${measures.length}):`);
    for (const m of measures) console.log(`  ${m}`);
    console.log(`\nViews (${views.length}):`);
    for (const v of views) console.log(`  ${v.name}`);
    if (joins.length > 0) {
      console.log(`\nJoins (${joins.length}):`);
      for (const j of joins) console.log(`  ${j}`);
    }
  }
}
