export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_email_allowlist: {
        Row: {
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
        }
        Update: {
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      appointment_day_blocks: {
        Row: {
          blocked_date: string
          created_at: string
          created_by: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_date: string
          created_at?: string
          created_by?: string | null
          reason?: string | null
        }
        Update: {
          blocked_date?: string
          created_at?: string
          created_by?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      appointment_slots: {
        Row: {
          capacity: number
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          published: boolean
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          published?: boolean
          starts_at: string
        }
        Update: {
          capacity?: number
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          published?: boolean
          starts_at?: string
        }
        Relationships: []
      }
      appointment_weekday_rotation: {
        Row: {
          next_position: number
          singleton: boolean
          updated_at: string
          weekday_order: number[]
        }
        ComputedFields: never
        Insert: {
          next_position?: number
          singleton?: boolean
          updated_at?: string
          weekday_order: number[]
        }
        Update: {
          next_position?: number
          singleton?: boolean
          updated_at?: string
          weekday_order?: number[]
        }
        Relationships: []
      }
      appointment_weekly_days: {
        Row: {
          created_at: string
          selected_weekdays: number[]
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          selected_weekdays: number[]
          week_start: string
        }
        Update: {
          created_at?: string
          selected_weekdays?: number[]
          week_start?: string
        }
        Relationships: []
      }
      appointments: {
        Row: {
          additional_information: string | null
          amount: number
          booking_type: string
          confirmation_email_queued_at: string | null
          created_at: string
          currency: string
          description: string
          duration_minutes: number
          email: string
          full_name: string
          id: string
          notification_last_error: string | null
          notification_retry_at: string | null
          payment_reference: string | null
          payment_status: string
          phone: string
          reminder_email_queued_at: string | null
          request_type: string | null
          service_category: string | null
          slot_id: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          additional_information?: string | null
          amount?: number
          booking_type: string
          confirmation_email_queued_at?: string | null
          created_at?: string
          currency?: string
          description: string
          duration_minutes?: number
          email: string
          full_name: string
          id?: string
          notification_last_error?: string | null
          notification_retry_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          phone: string
          reminder_email_queued_at?: string | null
          request_type?: string | null
          service_category?: string | null
          slot_id: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          additional_information?: string | null
          amount?: number
          booking_type?: string
          confirmation_email_queued_at?: string | null
          created_at?: string
          currency?: string
          description?: string
          duration_minutes?: number
          email?: string
          full_name?: string
          id?: string
          notification_last_error?: string | null
          notification_retry_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          phone?: string
          reminder_email_queued_at?: string | null
          request_type?: string | null
          service_category?: string | null
          slot_id?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "appointment_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_report_private: {
        Row: {
          created_at: string
          discovery_run_id: string
          full_report: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discovery_run_id: string
          full_report: NonNullable<Json>
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          discovery_run_id?: string
          full_report?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discovery_report_private_discovery_run_id_fkey"
            columns: ["discovery_run_id"]
            isOneToOne: true
            referencedRelation: "discovery_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      discovery_runs: {
        Row: {
          context: string | null
          created_at: string
          currency: string
          discovery_mode: string
          id: string
          payment_reference: string | null
          payment_status: string
          preview: NonNullable<Json>
          price: number | null
          pricing_tier: string | null
          question: string
          recommendations: NonNullable<Json>
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context?: string | null
          created_at?: string
          currency?: string
          discovery_mode?: string
          id?: string
          payment_reference?: string | null
          payment_status?: string
          preview?: NonNullable<Json>
          price?: number | null
          pricing_tier?: string | null
          question: string
          recommendations?: NonNullable<Json>
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          context?: string | null
          created_at?: string
          currency?: string
          discovery_mode?: string
          id?: string
          payment_reference?: string | null
          payment_status?: string
          preview?: NonNullable<Json>
          price?: number | null
          pricing_tier?: string | null
          question?: string
          recommendations?: NonNullable<Json>
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      info_discovery_requests: {
        Row: {
          assessment_notes: string | null
          category: string
          context: string | null
          created_at: string
          currency: string
          id: string
          preview_text: string | null
          question: string
          quoted_amount: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_notes?: string | null
          category?: string
          context?: string | null
          created_at?: string
          currency?: string
          id?: string
          preview_text?: string | null
          question: string
          quoted_amount?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assessment_notes?: string | null
          category?: string
          context?: string | null
          created_at?: string
          currency?: string
          id?: string
          preview_text?: string | null
          question?: string
          quoted_amount?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      information_product_entitlements: {
        Row: {
          access_status: string
          expires_at: string | null
          granted_at: string
          id: string
          order_id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_status?: string
          expires_at?: string | null
          granted_at?: string
          id?: string
          order_id: string
          product_id: string
          user_id: string
        }
        Update: {
          access_status?: string
          expires_at?: string | null
          granted_at?: string
          id?: string
          order_id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "information_product_entitlements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "information_product_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "information_product_entitlements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "information_products"
            referencedColumns: ["id"]
          },
        ]
      }
      information_product_orders: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          payment_status: string
          product_id: string
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency: string
          id?: string
          paid_at?: string | null
          payment_status?: string
          product_id: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          payment_status?: string
          product_id?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "information_product_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "information_products"
            referencedColumns: ["id"]
          },
        ]
      }
      information_products: {
        Row: {
          access_duration_days: number | null
          created_at: string
          currency: string
          deliverable_content: NonNullable<Json>
          delivery_format: string
          description: string
          geography: string | null
          id: string
          intelligence_record_id: string | null
          preview_content: NonNullable<Json>
          price: number
          pricing_method: string
          product_status: string
          product_type: string
          published_at: string | null
          scope: string | null
          sector_id: string | null
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_duration_days?: number | null
          created_at?: string
          currency?: string
          deliverable_content?: NonNullable<Json>
          delivery_format?: string
          description: string
          geography?: string | null
          id?: string
          intelligence_record_id?: string | null
          preview_content?: NonNullable<Json>
          price?: number
          pricing_method?: string
          product_status?: string
          product_type?: string
          published_at?: string | null
          scope?: string | null
          sector_id?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          access_duration_days?: number | null
          created_at?: string
          currency?: string
          deliverable_content?: NonNullable<Json>
          delivery_format?: string
          description?: string
          geography?: string | null
          id?: string
          intelligence_record_id?: string | null
          preview_content?: NonNullable<Json>
          price?: number
          pricing_method?: string
          product_status?: string
          product_type?: string
          published_at?: string | null
          scope?: string | null
          sector_id?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "information_products_intelligence_record_id_fkey"
            columns: ["intelligence_record_id"]
            isOneToOne: false
            referencedRelation: "intelligence_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "information_products_intelligence_record_id_fkey"
            columns: ["intelligence_record_id"]
            isOneToOne: false
            referencedRelation: "published_intelligence_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "information_products_sector_id_fkey"
            columns: ["sector_id"]
            isOneToOne: false
            referencedRelation: "intelligence_sectors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "information_products_sector_id_fkey"
            columns: ["sector_id"]
            isOneToOne: false
            referencedRelation: "published_intelligence_sectors"
            referencedColumns: ["id"]
          },
        ]
      }
      infoservice_attachments: {
        Row: {
          created_at: string
          file_name: string
          id: string
          mime_type: string | null
          request_id: string
          size_bytes: number
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          mime_type?: string | null
          request_id: string
          size_bytes: number
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          request_id?: string
          size_bytes?: number
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "infoservice_attachments_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "infoservice_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      infoservice_messages: {
        Row: {
          body: string
          id: string
          provider_message_id: string | null
          recipient_email: string
          request_id: string
          sent_at: string
          sent_by: string | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          body: string
          id?: string
          provider_message_id?: string | null
          recipient_email: string
          request_id: string
          sent_at?: string
          sent_by?: string | null
          subject: string
        }
        Update: {
          body?: string
          id?: string
          provider_message_id?: string | null
          recipient_email?: string
          request_id?: string
          sent_at?: string
          sent_by?: string | null
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "infoservice_messages_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "infoservice_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      infoservice_requests: {
        Row: {
          assessment_notes: string | null
          category: string
          created_at: string
          currency: string
          email: string
          full_name: string
          id: string
          phone: string | null
          quoted_amount: number | null
          request_details: string
          request_summary: string | null
          request_type: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assessment_notes?: string | null
          category: string
          created_at?: string
          currency?: string
          email: string
          full_name: string
          id?: string
          phone?: string | null
          quoted_amount?: number | null
          request_details: string
          request_summary?: string | null
          request_type?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          assessment_notes?: string | null
          category?: string
          created_at?: string
          currency?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          quoted_amount?: number | null
          request_details?: string
          request_summary?: string | null
          request_type?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      intelligence_records: {
        Row: {
          collected_at: string
          content: NonNullable<Json>
          country: string | null
          created_at: string
          evidence_url: string | null
          geography: string | null
          id: string
          last_verified_at: string | null
          next_review_at: string | null
          public_content: NonNullable<Json>
          publication_status: string
          published_at: string | null
          record_type: string
          sector_id: string
          source_id: string | null
          source_reference: string | null
          summary: string | null
          title: string
          updated_at: string
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          collected_at?: string
          content?: NonNullable<Json>
          country?: string | null
          created_at?: string
          evidence_url?: string | null
          geography?: string | null
          id?: string
          last_verified_at?: string | null
          next_review_at?: string | null
          public_content?: NonNullable<Json>
          publication_status?: string
          published_at?: string | null
          record_type?: string
          sector_id: string
          source_id?: string | null
          source_reference?: string | null
          summary?: string | null
          title: string
          updated_at?: string
          verification_status?: string
        }
        Update: {
          collected_at?: string
          content?: NonNullable<Json>
          country?: string | null
          created_at?: string
          evidence_url?: string | null
          geography?: string | null
          id?: string
          last_verified_at?: string | null
          next_review_at?: string | null
          public_content?: NonNullable<Json>
          publication_status?: string
          published_at?: string | null
          record_type?: string
          sector_id?: string
          source_id?: string | null
          source_reference?: string | null
          summary?: string | null
          title?: string
          updated_at?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "intelligence_records_sector_id_fkey"
            columns: ["sector_id"]
            isOneToOne: false
            referencedRelation: "intelligence_sectors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intelligence_records_sector_id_fkey"
            columns: ["sector_id"]
            isOneToOne: false
            referencedRelation: "published_intelligence_sectors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intelligence_records_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "intelligence_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      intelligence_sectors: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      intelligence_sources: {
        Row: {
          access_status: string
          acquisition_mode: string
          created_at: string
          id: string
          institution: string | null
          is_active: boolean
          last_checked_at: string | null
          name: string
          notes: string | null
          source_type: string
          source_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_status?: string
          acquisition_mode?: string
          created_at?: string
          id?: string
          institution?: string | null
          is_active?: boolean
          last_checked_at?: string | null
          name: string
          notes?: string | null
          source_type?: string
          source_url?: string | null
          updated_at?: string
        }
        Update: {
          access_status?: string
          acquisition_mode?: string
          created_at?: string
          id?: string
          institution?: string | null
          is_active?: boolean
          last_checked_at?: string | null
          name?: string
          notes?: string | null
          source_type?: string
          source_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          customer_email: string | null
          customer_name: string | null
          description: string
          discovery_request_id: string | null
          discovery_run_id: string | null
          due_at: string | null
          id: string
          infoservice_request_id: string | null
          invoice_number: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          description: string
          discovery_request_id?: string | null
          discovery_run_id?: string | null
          due_at?: string | null
          id?: string
          infoservice_request_id?: string | null
          invoice_number: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          description?: string
          discovery_request_id?: string | null
          discovery_run_id?: string | null
          due_at?: string | null
          id?: string
          infoservice_request_id?: string | null
          invoice_number?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_discovery_request_id_fkey"
            columns: ["discovery_request_id"]
            isOneToOne: false
            referencedRelation: "info_discovery_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_discovery_run_id_fkey"
            columns: ["discovery_run_id"]
            isOneToOne: false
            referencedRelation: "discovery_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_infoservice_request_id_fkey"
            columns: ["infoservice_request_id"]
            isOneToOne: false
            referencedRelation: "infoservice_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_records: {
        Row: {
          amount: number
          confirmed_at: string | null
          created_at: string
          currency: string
          id: string
          invoice_id: string
          provider: string
          provider_reference: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          id?: string
          invoice_id: string
          provider?: string
          provider_reference?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          confirmed_at?: string | null
          created_at?: string
          currency?: string
          id?: string
          invoice_id?: string
          provider?: string
          provider_reference?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_records_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          created_by: string | null
          discovery_request_id: string | null
          discovery_run_id: string | null
          id: string
          infoservice_request_id: string | null
          invoice_id: string | null
          limitations: string | null
          methodology: string | null
          released_at: string | null
          report_content: Json | null
          status: string
          storage_path: string | null
          summary: string | null
          title: string
          updated_at: string
          user_id: string
          verification_status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          discovery_request_id?: string | null
          discovery_run_id?: string | null
          id?: string
          infoservice_request_id?: string | null
          invoice_id?: string | null
          limitations?: string | null
          methodology?: string | null
          released_at?: string | null
          report_content?: Json | null
          status?: string
          storage_path?: string | null
          summary?: string | null
          title: string
          updated_at?: string
          user_id: string
          verification_status?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          discovery_request_id?: string | null
          discovery_run_id?: string | null
          id?: string
          infoservice_request_id?: string | null
          invoice_id?: string | null
          limitations?: string | null
          methodology?: string | null
          released_at?: string | null
          report_content?: Json | null
          status?: string
          storage_path?: string | null
          summary?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          verification_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_discovery_request_id_fkey"
            columns: ["discovery_request_id"]
            isOneToOne: false
            referencedRelation: "info_discovery_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_discovery_run_id_fkey"
            columns: ["discovery_run_id"]
            isOneToOne: false
            referencedRelation: "discovery_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_infoservice_request_id_fkey"
            columns: ["infoservice_request_id"]
            isOneToOne: false
            referencedRelation: "infoservice_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      request_activity: {
        Row: {
          activity_type: string
          actor_id: string | null
          created_at: string
          discovery_request_id: string | null
          id: string
          infoservice_request_id: string | null
          message: string
          user_id: string
          visible_to_customer: boolean
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          actor_id?: string | null
          created_at?: string
          discovery_request_id?: string | null
          id?: string
          infoservice_request_id?: string | null
          message: string
          user_id: string
          visible_to_customer?: boolean
        }
        Update: {
          activity_type?: string
          actor_id?: string | null
          created_at?: string
          discovery_request_id?: string | null
          id?: string
          infoservice_request_id?: string | null
          message?: string
          user_id?: string
          visible_to_customer?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "request_activity_discovery_request_id_fkey"
            columns: ["discovery_request_id"]
            isOneToOne: false
            referencedRelation: "info_discovery_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_activity_infoservice_request_id_fkey"
            columns: ["infoservice_request_id"]
            isOneToOne: false
            referencedRelation: "infoservice_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      published_intelligence_directory: {
        Row: {
          country: string | null
          geography: string | null
          id: string | null
          public_content: Json | null
          published_at: string | null
          record_type: string | null
          sector_id: string | null
          sector_name: string | null
          summary: string | null
          title: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "intelligence_records_sector_id_fkey"
            columns: ["sector_id"]
            isOneToOne: false
            referencedRelation: "intelligence_sectors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intelligence_records_sector_id_fkey"
            columns: ["sector_id"]
            isOneToOne: false
            referencedRelation: "published_intelligence_sectors"
            referencedColumns: ["id"]
          },
        ]
      }
      published_intelligence_sectors: {
        Row: {
          description: string | null
          display_order: number | null
          id: string | null
          name: string | null
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          display_order?: number | null
          id?: string | null
          name?: string | null
          slug?: string | null
        }
        Update: {
          description?: string | null
          display_order?: number | null
          id?: string | null
          name?: string | null
          slug?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      confirm_manual_invoice_payment: {
        Args: { p_invoice_id: string; p_provider_reference?: string }
        Returns: undefined
      }
      create_appointment: {
        Args: {
          p_additional_information?: string
          p_booking_type: string
          p_description: string
          p_duration_minutes: number
          p_email: string
          p_full_name: string
          p_phone: string
          p_request_type: string
          p_service_category: string
          p_slot_id: string
        }
        Returns: Json
      }
      ensure_automatic_appointment_slots: {
        Args: { p_until?: string }
        Returns: undefined
      }
      get_public_appointment_slots: {
        Args: { p_from?: string; p_to?: string }
        Returns: {
          ends_at: string
          id: string
          remaining: number
          starts_at: string
        }[]
      }
      get_public_operations_totals: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      has_admin_role: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_staff_role: { Args: Record<PropertyKey, never>; Returns: boolean }
      submit_infoservice_request: {
        Args: {
          p_category: string
          p_email: string
          p_full_name: string
          p_phone?: string
          p_request_details: string
          p_request_summary?: string
          p_request_type?: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
