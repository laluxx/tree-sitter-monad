/**
 * @file Tree sitter grammar for the Monad programming language
 * @author Laluxx <lorenzoaddamo10@gmail.com>
 * @license MIT
 */

module.exports = grammar({
  name: 'monad',

  extras: $ => [
    /\s/,
    $.line_comment,
    $.block_comment,
  ],

  word: $ => $.identifier,

  conflicts: $ => [
    [$._expression, $.type_arrow],
    [$._expression, $.type_application],
    [$.function_header, $._type_expr],
    [$._pattern, $._expression],
  ],

  rules: {

    source_file: $ => repeat($._top_level),

///// Top-level forms

    _top_level: $ => choice(
      $.module_declaration,
      $.import_declaration,
      $.function_definition,
      $.variable_definition,
      $.test_block,
      $._expression,
    ),

    // (module Name [export1 export2 ...])
    module_declaration: $ => seq(
      '(', 'module',
      field('name', $.module_name),
      optional(field('exports', $.export_list)),
      ')',
    ),

    export_list: $ => seq('[', repeat($.identifier), ']'),

    // (import [qualified] ModName [:as Alias] [hiding [x y]] [[x y]])
    import_declaration: $ => seq(
      '(', 'import',
      optional('qualified'),
      field('module', $.module_name),
      optional(seq(':as', field('alias', $.identifier))),
      optional(choice(
        seq('hiding', field('hidden', $.import_list)),
        field('only', $.import_list),
      )),
      ')',
    ),

    import_list: $ => seq('[', repeat($.identifier), ']'),

    // (define (fname [param :: Type] ... -> RetType) body ...)
    function_definition: $ => prec(2, seq(
      '(', 'define',
      field('header', $.function_header),
      repeat(field('body', $._expression)),
      ')',
    )),

    function_header: $ => seq(
      '(',
      field('name', $.identifier),
      repeat(field('param', choice(
        $.typed_param,
        $.identifier,
      ))),
      optional(seq('->', field('return_type', $._type_expr))),
      ')',
    ),

    // (define [varname :: Type] value)  or  (define varname value)
    variable_definition: $ => prec(1, seq(
      '(', 'define',
      field('name', choice($.typed_annotation, $.identifier)),
      optional(field('value', $._expression)),
      ')',
    )),

    // (tests ...) / (test "name" body ...)
    test_block: $ => seq(
      '(', choice('tests', 'test'),
      repeat($._expression),
      ')',
    ),

///// Type annotations

    // [name :: Type]  — used in define and as expressions
    typed_annotation: $ => seq(
      '[',
      field('name', $.identifier),
      '::',
      field('type', $._type_expr),
      ']',
    ),

    // [param :: Type]  — used inside function headers
    typed_param: $ => seq(
      '[',
      field('name', $.identifier),
      '::',
      field('type', $._type_expr),
      ']',
    ),

    _type_expr: $ => choice(
      $.type_arrow,
      $.type_application,
      $.type_list,
      $.type_name,
    ),

    // T -> U -> V
    type_arrow: $ => prec.right(1, seq(
      choice($.type_name, $.type_list),
      '->',
      $._type_expr,
    )),

    // Maybe Int, List String, etc.
    type_application: $ => prec.left(2, seq(
      $.type_name,
      repeat1($.type_name),
    )),

    // [T]
    type_list: $ => seq('[', $._type_expr, ']'),

    // A bare type name — uppercase (module/type) or lowercase (type var)
    type_name: $ => choice($.module_name, $.identifier),

///// Expressions
// Monad supports three call styles:
//   prefix S-expr:  (+ 3 3)
//   infix S-expr:   (3 + 3)
//   bare infix:     3 + 3

    _expression: $ => choice(
      // Literals
      $._literal,
      // Identifiers and wildcards
      $.identifier,
      $.wildcard,
      // Quoting
      $.quoted,
      $.unquoted,
      $.splice,
      // Backtick infix:  `fun`
      $.infix_expression,
      // Feature flags: #+ #-
      $.feature_flag,
      // Type annotations as expressions: [x :: T]
      $.typed_annotation,
      // Set membership: x ∈ S
      $.set_member,
      // Bare infix:  3 + 3  (wisp style, no parens)
      $.infix_application,
      // Lambda: (lambda ...)
      $.lambda_expression,
      // Match: (match ...)
      $.match_expression,
      // Let forms
      $.let_expression,
      // Control flow
      $.if_expression,
      $.cond_expression,
      $.case_expression,
      $.begin_expression,
      $.when_expression,
      $.unless_expression,
      // Loops
      $.for_expression,
      $.while_expression,
      $.until_expression,
      // Assembly
      $.asm_expression,
      // Layout blocks
      $.layout_expression,
      // Includes
      $.include_expression,
      // Type system
      $.type_declaration,
      $.data_declaration,
      $.class_declaration,
      $.instance_declaration,
      // Mutation
      $.set_expression,
      // Misc
      $.error_expression,
      $.where_expression,
      // Prefix or infix S-expr call — catch-all, must be last
      $.call_expression,
    ),

    // (f arg1 arg2 ...)     — prefix:  (+ 3 3)
    // (arg1 op arg2 ...)    — infix:   (3 + 3)
    // Both parse identically as call_expression; highlighting queries
    // can distinguish them by checking if child[0] is an operator.
    call_expression: $ => prec(-1, seq(
      '(', $._expression, repeat($._expression), ')',
    )),

    // Bare infix:  expr op expr   e.g.  3 + 3  or  x * y
    // Uses _atom on both sides to avoid infinite left-recursion
    infix_application: $ => prec.left(1, seq(
      field('left', $._atom),
      field('operator', $.operator),
      field('right', $._atom),
    )),

    // Atoms — things that can sit around a bare infix operator without parens
    _atom: $ => choice(
      $._literal,
      $.identifier,
      $.call_expression,
    ),

    // Pure operator token — symbol sequences only, no letters
    operator: $ => /[+\-*/<>=!?$%&^~|@]+/,

///// Lambda

    // (lambda [x :: T] body ...)  or  (lambda x body ...)
    lambda_expression: $ => seq(
      '(', 'lambda',
      field('param', choice($.typed_param, $.identifier, $.param_list)),
      repeat(field('body', $._expression)),
      ')',
    ),

    // (x y z)  — unnamed param list inside lambda
    param_list: $ => seq(
      '(',
      repeat(choice($.typed_param, $.identifier)),
      ')',
    ),

///// Match / patterns

    // (match expr (pat body ...) ...)
    match_expression: $ => seq(
      '(', 'match',
      field('subject', $._expression),
      repeat($.match_arm),
      ')',
    ),

    match_arm: $ => seq(
      '(',
      field('pattern', $._pattern),
      repeat(field('body', $._expression)),
      ')',
    ),

    _pattern: $ => choice(
      $.wildcard,
      $._literal,
      $.identifier,
      $.constructor_pattern,
      $.list_pattern,
      $.tuple_pattern,
    ),

    wildcard: $ => '_',

    // (Ctor pat1 pat2 ...)
    constructor_pattern: $ => seq(
      '(',
      field('constructor', $.identifier),
      repeat($._pattern),
      ')',
    ),

    // [pat1 pat2 ...]
    list_pattern: $ => seq('[', repeat($._pattern), ']'),

    // (pat1 , pat2 , ...)
    tuple_pattern: $ => seq(
      '(',
      $._pattern,
      repeat1(seq(',', $._pattern)),
      ')',
    ),

///// Let forms

    // (let [x val] body ...)  /  (let* ...)  /  (letrec ...)
    let_expression: $ => seq(
      '(', choice('let', 'let*', 'letrec'),
      field('binding', $.let_binding),
      repeat(field('body', $._expression)),
      ')',
    ),

    let_binding: $ => seq(
      '[',
      field('name', $.identifier),
      field('value', $._expression),
      ']',
    ),

///// Control flow

    // (if cond then else?)
    if_expression: $ => seq(
      '(', 'if',
      field('condition', $._expression),
      field('then', $._expression),
      optional(field('else', $._expression)),
      ')',
    ),

    // (cond (test result) ... (else result))
    cond_expression: $ => seq(
      '(', 'cond',
      repeat($.cond_clause),
      ')',
    ),

    cond_clause: $ => seq(
      '(',
      field('test', choice('else', $._expression)),
      field('result', $._expression),
      ')',
    ),

    // (case expr (val body ...) ...)
    case_expression: $ => seq(
      '(', 'case',
      field('subject', $._expression),
      repeat($.case_clause),
      ')',
    ),

    case_clause: $ => seq(
      '(',
      field('value', $._expression),
      repeat(field('body', $._expression)),
      ')',
    ),

    // (begin expr ...)
    begin_expression: $ => seq(
      '(', 'begin',
      repeat($._expression),
      ')',
    ),

    // (when cond body ...)
    when_expression: $ => seq(
      '(', 'when',
      field('condition', $._expression),
      repeat(field('body', $._expression)),
      ')',
    ),

    // (unless cond body ...)
    unless_expression: $ => seq(
      '(', 'unless',
      field('condition', $._expression),
      repeat(field('body', $._expression)),
      ')',
    ),

///// Loops

    // (for expr ...)
    for_expression: $ => seq(
      '(', 'for',
      repeat($._expression),
      ')',
    ),

    // (while cond body ...)
    while_expression: $ => seq(
      '(', 'while',
      field('condition', $._expression),
      repeat(field('body', $._expression)),
      ')',
    ),

    // (until cond body ...)
    until_expression: $ => seq(
      '(', 'until',
      field('condition', $._expression),
      repeat(field('body', $._expression)),
      ')',
    ),

///// Assembly

    // (asm
    //   label:
    //   mov %rax 42
    //   ret)
    asm_expression: $ => seq(
      '(', 'asm',
      repeat($.asm_line),
      ')',
    ),

    asm_line: $ => choice(
      $.asm_label,
      $.asm_instruction,
    ),

    // label:
    asm_label: $ => seq(
      field('name', $.identifier), ':',
    ),

    // mnemonic operand operand ...
    asm_instruction: $ => prec.left(seq(
      field('mnemonic', $.identifier),
      repeat(field('operand', $._asm_operand)),
    )),

    _asm_operand: $ => choice(
      $.asm_register,
      $.asm_immediate,
      $.asm_memory,
      $.identifier,
      $._literal,
    ),

    // %rax %rbx etc.
    asm_register: $ => /%[a-z][a-z0-9]*/,

    // $42 or $0xff
    asm_immediate: $ => seq('$', choice($.number, $.hex_number)),

    // 8(%rsp) or (%rbp)
    asm_memory: $ => prec(2, seq(
      optional(choice($.number, $.identifier)),
      '(', $.asm_register, ')',
    )),

///// Layout

    // (layout
    //   [name :: Type]
    //   [name :: Type])
    layout_expression: $ => seq(
      '(', 'layout',
      repeat($.layout_row),
      ')',
    ),

    layout_row: $ => seq('[', repeat($._expression), ']'),

///// Include

    // (include <stdio.h>)  or  (include "myfile.mon")
    include_expression: $ => seq(
      '(', 'include',
      choice($.string, $.c_include),
      ')',
    ),

    // <stdio.h>
    c_include: $ => seq('<', /[^>\n]+/, '>'),

///// Type system

    // (type Name ...)
    type_declaration: $ => seq(
      '(', 'type',
      field('name', $.type_name),
      repeat($._expression),
      ')',
    ),

    // (data TypeName Ctor1 (Ctor2 T1 T2) ... [deriving [Show Eq]])
    data_declaration: $ => seq(
      '(', 'data',
      field('name', $.type_name),
      repeat(field('constructor', choice($.identifier, $.call_expression))),
      optional(seq('deriving', '[', repeat($.identifier), ']')),
      ')',
    ),

    // (class Name where ...)
    class_declaration: $ => seq(
      '(', 'class',
      field('name', $._expression),
      repeat($._expression),
      ')',
    ),

    // (instance Class Type where ...)
    instance_declaration: $ => seq(
      '(', 'instance',
      field('class', $._expression),
      repeat($._expression),
      ')',
    ),

///// Mutation

    // (set! name value)  or  (set name value)
    set_expression: $ => seq(
      '(', choice('set!', 'set'),
      field('name', $.identifier),
      field('value', $._expression),
      ')',
    ),

///// Misc

    // (error "msg" ...)
    error_expression: $ => seq(
      '(', 'error',
      repeat($._expression),
      ')',
    ),

    // (where expr definitions ...)
    where_expression: $ => seq(
      '(', 'where',
      repeat($._expression),
      ')',
    ),

///// Quoting

    // 'expr
    quoted: $ => seq("'", $._expression),

    // ,expr  — unquote
    unquoted: $ => seq(',', $._expression),

    // ,@expr — splice
    splice: $ => seq(',@', $._expression),

///// Infix backtick:  x `fun` y  — the backticks become invisible in the editor

    infix_expression: $ => prec(2, seq(
      '`', $.identifier, '`',
    )),

///// Set membership:  x ∈ S

    set_member: $ => seq(
      field('element', $._atom),
      '∈',
      field('set', $._atom),
    ),

///// Feature flags:  #+feature  #-feature  #+(expr)

    feature_flag: $ => choice(
      seq('#-', $.identifier),
      seq('#+', $._expression),
    ),

///// Literals

    _literal: $ => choice(
      $.string,
      $.character,
      $.float,       // must be before number
      $.hex_number,  // must be before number
      $.number,
      $.boolean,
    ),

    // "hello \"world\""
    string: $ => seq(
      '"',
      repeat(choice(
        /[^"\\]+/,
        $.escape_sequence,
      )),
      '"',
    ),

    escape_sequence: $ => /\\./,

    // 'a'  '\n'  '\\'
    character: $ => token(seq(
      "'",
      choice(
        /[^'\\]/,
        /\\./,
      ),
      "'",
    )),

    float:      $ => token(/-?[0-9]+\.[0-9]+/),
    hex_number: $ => token(/0x[0-9a-fA-F]+/),
    number:     $ => token(/-?[0-9]+/),
    boolean:    $ => choice('#t', '#f'),

///// Identifiers

    // Regular identifiers and operator identifiers
    identifier: $ => token(choice(
      // Alphanumeric: foo  bar'  my-fn!  set!
      /[a-zA-Z_][a-zA-Z0-9_'!?$%&*/+<=>.^~-]*/,
      // Operator starting with + * / < > = ! ? $ % & ^ ~
      /[+*/<>=!?$%&^~][+\-*/<>=!?$%&^~.]*/,
      // Operator starting with - (must be followed by another op char to avoid
      // confusion with negative numbers)
      /-[+*/<>=!?$%&^~.]+/,
    )),

    // Module and type names always start uppercase
    module_name: $ => /[A-Z][a-zA-Z0-9_]*/,

///// Comments

    // ; line comment to end of line
    line_comment: $ => /;[^\n]*/,

    // -| inline block comment |-
    // -| paragraph comment (no closing |-) goes until blank line
    block_comment: $ => seq(
      '-|',
      repeat(choice(
        /[^|]+/,
        /\|[^-]/,
      )),
      '|-',
    ),
  },
});
