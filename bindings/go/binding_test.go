package tree_sitter_monad_test

import (
	"testing"

	tree_sitter "github.com/tree-sitter/go-tree-sitter"
	tree_sitter_monad "github.com/laluxx/tree-sitter-monad/bindings/go"
)

func TestCanLoadGrammar(t *testing.T) {
	language := tree_sitter.NewLanguage(tree_sitter_monad.Language())
	if language == nil {
		t.Errorf("Error loading Monad grammar")
	}
}
