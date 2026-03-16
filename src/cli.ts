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

import {Command, Option} from '@commander-js/extra-typings';
import {runCommand} from './commands/run';
import {loadConfig, malloyConfig} from './config';
import {
  createConnectionCommand,
  updateConnectionCommand,
  describeConnectionCommand,
  listConnectionsCommand,
  removeConnectionCommand,
  showConnectionCommand,
  testConnectionCommand,
} from './commands/connections';
import {createBasicLogger, silenceOut} from './log';
import {loadConnections} from './connections/connection_manager';
import {showThirdPartyCommand} from './commands/third_party';
import {compileCommand} from './commands/compile';
import {buildCommand} from './commands/build';
import {sourcesCommand} from './commands/sources';
import {describeCommand} from './commands/describe';
import {queriesCommand} from './commands/queries';
import {runQueryCommand} from './commands/run_query';

const compileDescription = `compile a Malloy file (.malloy or .malloysql)

When compiling a MalloySQL file, all statements in the file are compiled sequentially.
If --index is passed, the statement at that 1-based index is compiled. If this statement
is a SQL statement, all Malloy statements (but no SQL statements) above that statement are
also compiled.

When compiling a query using a Malloy file....`;

const afterCompileHelp = `

Examples:

Compile a MalloySQL file and output SQL:
compile file.malloysql -o malloy compiled-sql

Compile a MalloySQL file and output each statement as SQL using JSON:
compile file.malloysql -f json`;

const runDescription = `execute a Malloy file (.malloy or .malloysql)

When executing a MalloySQL file, all statements in the file are executed sequentially.
If --index is passed, the statement at that 1-based index is executed. If this statement
is a SQL statement, all Malloy statements (but no SQL statements) above that statement are
also executed.

When executing a Malloy file, include either a name to a query (--name), the index of a
query (--index), or a new query as the final argument.`;

const afterRunHelp = `

Examples:

Run a MalloySQL file and output the malloy, the compiled SQL, and results:
run file.malloysql -o malloy compiled-sql results

Run a MalloySQL file and output each statement as SQL:
run file.malloysql -f json

Run the second MalloySQL statement in a file and output the results:
run file.malloysql --index 2 -o results

Run a Malloy query using file.malloy and output the results as JSON:
run file.malloy "source->{ aggregate: my_field }"`;

export function createCLI(): Command {
  const cli = new Command()
    // global options
    .version(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (<any>process).MALLOY_CLI_VERSION
        ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (<any>process).MALLOY_CLI_VERSION
        : 'development'
    )
    .name('malloy-cli')
    .addOption(new Option('--quiet', 'silence output'))
    .addOption(new Option('-d, --debug', 'print debug-level logs to stdout'))
    .addOption(
      new Option('-l, --log-level <level>', 'log level')
        .choices(['error', 'warn', 'info', 'debug'] as const)
        .default('warn' as const)
    )
    .addOption(
      new Option(
        '-c, --config <path>',
        'path to malloy-config.json or directory containing it'
      )
    );

  if (process.env.NODE_ENV === 'test') {
    // silence output and don't process.exit(1) when testing

    // NOTE! exitOverride is copied to commands upon command creation, so setting
    // this after a command is created will mean that command does NOT have the exit
    // overridden. Feels like a bug with Commander but whatever we can solve by
    // setting here before any subcommands are created.
    cli.exitOverride();
    cli.configureOutput({
      outputError: () => {},
    });
  } else {
    // Red "Error:" if exiting with error
    // TODO some parse errors also output "error:", strip that
    cli.configureOutput({
      outputError: (str, write) => write(`\x1b[31mError:\x1b[0m ${str}`),
    });
  }

  // config, logging, connections
  cli.hook('preAction', async (_thisCommand, _actionCommand) => {
    // if packaged, respect debug flag, but if not, debug = true
    if (cli.opts().debug) createBasicLogger('debug');
    else createBasicLogger(cli.opts().logLevel);

    if (cli.opts().quiet) silenceOut();

    await loadConfig(cli.opts().config);
    loadConnections(malloyConfig);
  });

  cli
    .command('compile <file>')
    .argument(
      '[query]',
      'a quoted query to be compiled (for .malloy files only)'
    )
    .addOption(
      new Option(
        '-i, --index <number>',
        'only run statement or query at index i (1-based)'
      )
        .conflicts('query-name')
        .argParser(parseFloat)
    )
    .addOption(
      new Option(
        '-n, --name <name>',
        'run a named query (.malloy file only)'
      ).conflicts('index')
    )
    .addOption(new Option('-j, --json', 'output json'))
    .summary('compile a Malloy file (.malloy or .malloysql)')
    .description(compileDescription)
    .addHelpText('after', afterCompileHelp)
    .action(compileCommand);

  cli
    .command('run <file>')
    .argument(
      '[query]',
      'a quoted query to be executed (for .malloy files only)'
    )
    .addOption(
      new Option(
        '-i, --index <number>',
        'only run statement or query at index i (1-based)'
      )
        .conflicts('query-name')
        .argParser(parseFloat)
    )
    .addOption(
      new Option(
        '-n, --name <name>',
        'run a named query (.malloy file only)'
      ).conflicts('index')
    )
    .addOption(new Option('-j, --json', 'output json'))
    .summary('execute a Malloy file (.malloy or .malloysql)')
    .description(runDescription)
    .addHelpText('after', afterRunHelp)
    .action(runCommand);

  cli
    .command('build')
    .argument('[paths...]', 'files or directories to build (default: ".")')
    .addOption(
      new Option(
        '--refresh <tables>',
        'force rebuild specific tables (conn:name,...)'
      ).argParser(val => val.split(','))
    )
    .addOption(
      new Option('--dry-run', 'show what would be built without executing')
    )
    .summary('build persistent tables from .malloy files')
    .description(
      `build persistent tables from .malloy files

Compiles each .malloy file, finds sources annotated with #@ persist, and
executes them in dependency order. Tables are created using the name specified
in the persist annotation (e.g. #@ persist name=my_table).

Results are tracked in the manifest so subsequent queries automatically use
the persisted tables. If a source hasn't changed since the last build, it is
skipped.

When given a directory, recursively finds all .malloy files. With no arguments,
builds from the current directory.`
    )
    .action(buildCommand);

  // ─── AI Introspection Commands ──────────────────────────────────────────────
  // These commands let an AI agent discover model structure without executing
  // queries. Designed for JSON output so LLMs can parse the results.

  cli
    .command('sources <file>')
    .addOption(new Option('-j, --json', 'output json'))
    .summary('list all sources in a Malloy model')
    .description(
      `list all sources (explores) in a Malloy model file

Shows each source with counts of dimensions, measures, and views.
Use --json for machine-readable output.`
    )
    .addHelpText(
      'after',
      `

Examples:

List sources in a model file:
sources model.malloy

List sources as JSON (for AI/LLM consumption):
sources model.malloy --json`
    )
    .action(sourcesCommand);

  cli
    .command('describe <file> <source>')
    .addOption(new Option('-j, --json', 'output json'))
    .summary('describe a source\'s fields and views')
    .description(
      `show dimensions, measures, and named views for a specific source

Lists all fields categorized by type: dimensions (for grouping/filtering),
measures (aggregations), views (named queries), and joins (related sources).`
    )
    .addHelpText(
      'after',
      `

Examples:

Describe the grants source:
describe model.malloy grants

Describe as JSON:
describe model.malloy grants --json`
    )
    .action(describeCommand);

  cli
    .command('queries <file>')
    .addOption(new Option('-j, --json', 'output json'))
    .summary('list all named queries across all sources')
    .description(
      `list every named query (view) across all sources in the model

Each query is shown with its source name. These query names can be
used with the run command's --name option.`
    )
    .addHelpText(
      'after',
      `

Examples:

List all queries:
queries model.malloy

List as JSON:
queries model.malloy --json`
    )
    .action(queriesCommand);

  cli
    .command('run-query <file>')
    .requiredOption('-s, --source <name>', 'source name (e.g., programs, grants)')
    .requiredOption(
      '-q, --query-name <name>',
      'named query/view to execute (e.g., budget_by_focus_area)'
    )
    .addOption(new Option('-j, --json', 'compact single-line json output'))
    .summary('execute a named query and output data')
    .description(
      `execute a named query (view) from a source and output the results

Runs source -> queryName and outputs the data array. Use --json for
compact single-line output suitable for AI/LLM consumption.`
    )
    .addHelpText(
      'after',
      `

Examples:

Run a query and get formatted output:
run-query model.malloy -s programs -q budget_by_focus_area

Run a query with compact JSON (for AI):
run-query model.malloy -s grants -q grants_by_region --json`
    )
    .action(runQueryCommand);

  const connections = cli
    .command('connections')
    .description('manage connection configuration');

  connections
    .command('list')
    .description('list all database connections')
    .action(listConnectionsCommand);

  connections
    .command('create <type> <name>')
    .description('add a new database connection')
    .argument('[props...]', 'connection properties as key=value pairs')
    .action(createConnectionCommand);

  connections
    .command('update <name>')
    .description('update an existing database connection')
    .argument('[props...]', 'connection properties as key=value pairs')
    .action(updateConnectionCommand);

  connections
    .command('describe [type]')
    .description('show available connection types and their properties')
    .action(describeConnectionCommand);

  connections
    .command('test')
    .description('test a database connection')
    .argument('<name>')
    .action(testConnectionCommand);

  connections
    .command('show')
    .description('show details for a database connection')
    .argument('<name>')
    .action(showConnectionCommand);

  connections
    .command('delete')
    .description('remove a database connection')
    .argument('<name>')
    .action(removeConnectionCommand);

  cli
    .command('third-party')
    .description('output third party license information')
    .action(showThirdPartyCommand);

  return cli;
}

export const cli = createCLI();
export async function run() {
  await cli.parseAsync(process.argv);
}
