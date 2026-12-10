package web

import (
	"embed"
	"io/fs"
)

// The development marker keeps Go-only unit tests buildable before the UI build.
//
//go:embed all:dist
var files embed.FS

func Assets() fs.FS {
	dir, err := fs.Sub(files, "dist")
	if err != nil {
		panic(err)
	}
	return dir
}
