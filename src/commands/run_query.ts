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

import fs from 'fs';
import {Runtime} from '@malloydata/malloy';
import url, {fileURLToPath} from 'node:url';
import {
  getBuildManifest,
  getConnectionLookup,
} from '../connections/connection_manager';
import {errorMessage, exitWithError} from '../util';

/**
 * Execute a named query (view) from a source and output clean JSON data.
 * Designed for AI/LLM consumption — outputs only the data array to stdout.
 */
export async function runQueryCommand(
  file: string,
  options: {
    source: string;
    queryName: string;
    json?: true | undefined;
  }
): Promise<void> {
  if (!options.source || !options.queryName) {
    exitWithError(
      'Both --source and --query-name are required. Example: run-query model.malloy -s programs -q budget_by_focus_area'
    );
  }

  const fileURL = url.pathToFileURL(file);

  const runtime = new Runtime({
    urlReader: {
      readURL: async (u: URL) => {
        return fs.readFileSync(fileURLToPath(u), 'utf8');
      },
    },
    connections: getConnectionLookup(fileURL),
    buildManifest: getBuildManifest(),
  });

  try {
    const modelMaterializer = runtime.loadModel(fileURL);
    // Build Malloy query: source -> view
    const queryString = `run: ${options.source} -> ${options.queryName}`;
    const query = modelMaterializer.loadQuery(queryString);

    const results = await query.run();
    const data = results.toJSON().queryResult.result;

    if (options.json) {
      // Compact single-line JSON for AI consumption
      console.log(JSON.stringify(data));
    } else {
      console.log(JSON.stringify(data, null, 2));
    }
  } catch (e) {
    exitWithError(`Query execution failed: ${errorMessage(e)}`);
  }
}
