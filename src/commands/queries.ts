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

export async function queriesCommand(
  file: string,
  options: {json?: true | undefined}
): Promise<void> {
  const model = await getCompiledModel(file);

  // Collect named views from each source
  const queries: {name: string; source: string}[] = [];

  for (const explore of model.explores) {
    const fields = explore.allFields;
    const viewFields = fields.filter(f => f.isQueryField());
    for (const view of viewFields) {
      queries.push({name: view.name, source: explore.name});
    }
  }

  if (options.json) {
    console.log(JSON.stringify(queries));
  } else {
    for (const q of queries) {
      console.log(`${q.source} -> ${q.name}`);
    }
  }
}
