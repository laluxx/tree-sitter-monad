; Keywords
[
  "define" "lambda" "match" "layout" "type" "data" "deriving"
  "let" "letrec" "let*" "if" "cond" "case" "else"
  "begin" "when" "unless" "error"
  "instance" "asm" "module" "import" "qualified" "hiding"
  "tests" "test" "include" "until"
  "for" "while" "class" "where" "set!" "set"
] @keyword

; Function names in definitions
(function_definition
  (function_header
    name: (identifier) @function))

; Variable names in typed annotations
(variable_definition
  name: (typed_annotation
    name: (identifier) @variable))

; Plain variable names
(variable_definition
  name: (identifier) @variable)

; Type names
(type_name) @type
(module_name) @type

; The :: operator
"::" @operator

; Arrow
"->" @operator

; Parameters
(typed_param
  name: (identifier) @variable.parameter)

; Wildcard
(wildcard) @variable.builtin

; Literals
(string) @string
(character) @string
(escape_sequence) @string.escape
(number) @number
(hex_number) @number
(float) @number
(boolean) @constant.builtin

; Feature flags
(feature_flag) @comment

; Assembly
(asm_label (identifier) @label)
(asm_instruction mnemonic: (identifier) @function.builtin)
(asm_register) @variable.builtin
(asm_immediate) @number

; Comments
(line_comment) @comment
(block_comment) @comment

; Quoting
"'" @operator
"`" @operator
"," @operator
",@" @operator

; Infix expressions
(infix_expression (identifier) @operator)

; Function calls — first position
(call_expression
  . (identifier) @function.call)
