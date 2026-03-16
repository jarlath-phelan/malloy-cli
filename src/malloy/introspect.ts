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
import {Model, Runtime} from '@malloydata/malloy';
import url, {fileURLToPath} from 'node:url';
import {
  getBuildManifest,
  getConnectionLookup,
} from '../connections/connection_manager';
import {errorMessage, exitWithError} from '../util';

/**
 * Compile a Malloy model file and return the Model object.
 * Used by introspection commands (sources, describe, queries)
 * that need the compiled model metadata without executing queries.
 */
export async function getCompiledModel(filePath: string): Promise<Model> {
  const fileURL = url.pathToFileURL(filePath);

  const runtime = new Runtime({
    urlReader: {
      readURL: async (url: URL) => {
        return fs.readFileSync(fileURLToPath(url), 'utf8');
      },
    },
    connections: getConnectionLookup(fileURL),
    buildManifest: getBuildManifest(),
  });

  try {
    return await runtime.getModel(fileURL);
  } catch (e) {
    exitWithError(`Failed to compile model: ${errorMessage(e)}`);
  }
}
