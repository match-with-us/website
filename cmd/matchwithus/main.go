package main

import (
	"context"
	"fmt"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/match-with-us/website/internal/server"
	"github.com/match-with-us/website/internal/store"
	"github.com/match-with-us/website/internal/store/db"
	"github.com/spf13/cobra"
)

func command() *cobra.Command {
	var filename string
	root := &cobra.Command{Use: "matchwithus", Version: "0.1.0", SilenceUsage: true, SilenceErrors: true}
	root.PersistentFlags().StringVar(&filename, "config", "config.yaml", "application YAML configuration")
	serve := &cobra.Command{Use: "serve", Args: cobra.NoArgs, Short: "Serve the website and API", RunE: func(cmd *cobra.Command, args []string) error {
		cfg, e := server.ReadConfig(filename)
		if e != nil {
			return e
		}
		s, e := server.Open(cmd.Context(), cfg)
		if e != nil {
			return e
		}
		defer s.Close()
		app := s.App()
		go func() { <-cmd.Context().Done(); _ = app.ShutdownWithTimeout(10 * time.Second) }()
		return app.Listen(cfg.Listen, fiber.ListenConfig{DisableStartupMessage: true})
	}}
	database := &cobra.Command{Use: "db", Short: "Manage the database"}
	database.AddCommand(&cobra.Command{Use: "migrate", Args: cobra.NoArgs, RunE: func(cmd *cobra.Command, args []string) error {
		cfg, e := server.ReadConfig(filename)
		if e != nil {
			return e
		}
		return store.Migrate(cmd.Context(), cfg.DatabaseURL)
	}})
	moderation := &cobra.Command{Use: "competition", Short: "Moderate published competitions"}
	for _, action := range []string{"hide", "restore"} {
		moderation.AddCommand(&cobra.Command{Use: action + " ID", Args: cobra.ExactArgs(1), RunE: func(cmd *cobra.Command, args []string) error {
			id, e := uuid.Parse(args[0])
			if e != nil {
				return fmt.Errorf("invalid competition UUID")
			}
			cfg, e := server.ReadConfig(filename)
			if e != nil {
				return e
			}
			pool, e := pgxpool.New(cmd.Context(), cfg.DatabaseURL)
			if e != nil {
				return e
			}
			defer pool.Close()
			n, e := db.New(pool).ModerateCompetition(cmd.Context(), db.ModerateCompetitionParams{ID: id.String(), Hidden: action == "hide"})
			if e == nil && n == 0 {
				return fmt.Errorf("competition not found")
			}
			return e
		}})
	}
	root.AddCommand(serve, database, moderation)
	return root
}
func main() {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	if err := command().ExecuteContext(ctx); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
