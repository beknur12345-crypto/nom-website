CREATE TABLE "messenger_handoffs" (
	"psid" text PRIMARY KEY NOT NULL,
	"paused_until" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
