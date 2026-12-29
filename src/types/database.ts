// Generated from the live Supabase database. Do not edit by hand: regenerate after each migration.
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
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string
          at: string
          detail: NonNullable<Json>
          id: number
          target_id: string | null
          target_table: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          at?: string
          detail?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          at?: string
          detail?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_table?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_log_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          booked_by: string | null
          created_at: string
          dependent_id: string | null
          doctor_id: string
          ends_at: string | null
          fee_kobo: number
          id: string
          kiosk_id: string | null
          mode: Database["public"]["Enums"]["visit_mode"]
          patient_id: string
          reason: string | null
          reminded_at: string | null
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
        }
        ComputedFields: never
        Insert: {
          booked_by?: string | null
          created_at?: string
          dependent_id?: string | null
          doctor_id: string
          ends_at?: string | null
          fee_kobo?: number
          id?: string
          kiosk_id?: string | null
          mode: Database["public"]["Enums"]["visit_mode"]
          patient_id: string
          reason?: string | null
          reminded_at?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["appointment_status"]
        }
        Update: {
          booked_by?: string | null
          created_at?: string
          dependent_id?: string | null
          doctor_id?: string
          ends_at?: string | null
          fee_kobo?: number
          id?: string
          kiosk_id?: string | null
          mode?: Database["public"]["Enums"]["visit_mode"]
          patient_id?: string
          reason?: string | null
          reminded_at?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["appointment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "appointments_booked_by_fkey"
            columns: ["booked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_dependent_id_fkey"
            columns: ["dependent_id"]
            isOneToOne: false
            referencedRelation: "dependents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_kiosk_id_fkey"
            columns: ["kiosk_id"]
            isOneToOne: false
            referencedRelation: "kiosks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      call_messages: {
        Row: {
          appointment_id: string
          body: string
          created_at: string
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          body: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Update: {
          appointment_id?: string
          body?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_messages_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      clinical_incidents: {
        Row: {
          appointment_id: string | null
          category: string
          created_at: string
          description: string
          handled_by: string | null
          id: string
          outcome: string | null
          reported_by: string
          severity: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          category: string
          created_at?: string
          description: string
          handled_by?: string | null
          id?: string
          outcome?: string | null
          reported_by: string
          severity: string
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          category?: string
          created_at?: string
          description?: string
          handled_by?: string | null
          id?: string
          outcome?: string | null
          reported_by?: string
          severity?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinical_incidents_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_incidents_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_incidents_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      complaints: {
        Row: {
          appointment_id: string | null
          category: string
          created_at: string
          handled_by: string | null
          id: string
          message: string
          refund_payment_id: string | null
          resolution: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          category: string
          created_at?: string
          handled_by?: string | null
          id?: string
          message: string
          refund_payment_id?: string | null
          resolution?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          appointment_id?: string | null
          category?: string
          created_at?: string
          handled_by?: string | null
          id?: string
          message?: string
          refund_payment_id?: string | null
          resolution?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaints_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaints_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaints_refund_payment_id_fkey"
            columns: ["refund_payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaints_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      consult_queue: {
        Row: {
          appointment_id: string | null
          created_at: string
          doctor_id: string | null
          id: string
          kiosk_id: string | null
          matched_at: string | null
          mode: Database["public"]["Enums"]["visit_mode"]
          patient_id: string
          reason: string
          status: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          doctor_id?: string | null
          id?: string
          kiosk_id?: string | null
          matched_at?: string | null
          mode: Database["public"]["Enums"]["visit_mode"]
          patient_id: string
          reason: string
          status?: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          doctor_id?: string | null
          id?: string
          kiosk_id?: string | null
          matched_at?: string | null
          mode?: Database["public"]["Enums"]["visit_mode"]
          patient_id?: string
          reason?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "consult_queue_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consult_queue_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consult_queue_kiosk_id_fkey"
            columns: ["kiosk_id"]
            isOneToOne: false
            referencedRelation: "kiosks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consult_queue_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      deletion_requests: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          reason: string | null
          review_note: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason?: string | null
          review_note?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason?: string | null
          review_note?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      dependents: {
        Row: {
          allergies: string | null
          created_at: string
          date_of_birth: string | null
          full_name: string
          id: string
          owner_id: string
          relationship: string | null
          sex: string | null
        }
        ComputedFields: never
        Insert: {
          allergies?: string | null
          created_at?: string
          date_of_birth?: string | null
          full_name: string
          id?: string
          owner_id: string
          relationship?: string | null
          sex?: string | null
        }
        Update: {
          allergies?: string | null
          created_at?: string
          date_of_birth?: string | null
          full_name?: string
          id?: string
          owner_id?: string
          relationship?: string | null
          sex?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dependents_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_availability: {
        Row: {
          doctor_id: string
          end_time: string
          id: string
          start_time: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          doctor_id: string
          end_time: string
          id?: string
          start_time: string
          weekday: number
        }
        Update: {
          doctor_id?: string
          end_time?: string
          id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "doctor_availability_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
        ]
      }
      doctors: {
        Row: {
          accepting_now: boolean
          bio: string | null
          created_at: string
          display_name: string
          fee_audio_kobo: number
          fee_clinic_kobo: number
          fee_video_kobo: number
          id: string
          languages: string[]
          licence_body: string
          mdcn_number: string | null
          provider_type: Database["public"]["Enums"]["provider_type"]
          slot_minutes: number
          specialty: string
          verified: boolean
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          accepting_now?: boolean
          bio?: string | null
          created_at?: string
          display_name: string
          fee_audio_kobo: number
          fee_clinic_kobo: number
          fee_video_kobo: number
          id: string
          languages?: string[]
          licence_body?: string
          mdcn_number?: string | null
          provider_type?: Database["public"]["Enums"]["provider_type"]
          slot_minutes?: number
          specialty: string
          verified?: boolean
          years_experience?: number | null
        }
        Update: {
          accepting_now?: boolean
          bio?: string | null
          created_at?: string
          display_name?: string
          fee_audio_kobo?: number
          fee_clinic_kobo?: number
          fee_video_kobo?: number
          id?: string
          languages?: string[]
          licence_body?: string
          mdcn_number?: string | null
          provider_type?: Database["public"]["Enums"]["provider_type"]
          slot_minutes?: number
          specialty?: string
          verified?: boolean
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "doctors_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_ups: {
        Row: {
          appointment_id: string
          created_at: string
          doctor_id: string
          due_on: string
          id: string
          note: string | null
          notified_at: string | null
          patient_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          created_at?: string
          doctor_id: string
          due_on: string
          id?: string
          note?: string | null
          notified_at?: string | null
          patient_id: string
          status?: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          doctor_id?: string
          due_on?: string
          id?: string
          note?: string | null
          notified_at?: string | null
          patient_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_receipts: {
        Row: {
          amount_kobo: number
          appointment_id: string
          created_at: string
          id: string
          kiosk_id: string
          method: string
          operator_id: string
          organisation_id: string | null
          patient_id: string
          payment_id: string | null
          receipt_no: string
          sponsor: string | null
        }
        ComputedFields: never
        Insert: {
          amount_kobo: number
          appointment_id: string
          created_at?: string
          id?: string
          kiosk_id: string
          method: string
          operator_id: string
          organisation_id?: string | null
          patient_id: string
          payment_id?: string | null
          receipt_no: string
          sponsor?: string | null
        }
        Update: {
          amount_kobo?: number
          appointment_id?: string
          created_at?: string
          id?: string
          kiosk_id?: string
          method?: string
          operator_id?: string
          organisation_id?: string | null
          patient_id?: string
          payment_id?: string | null
          receipt_no?: string
          sponsor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hub_receipts_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_receipts_kiosk_id_fkey"
            columns: ["kiosk_id"]
            isOneToOne: false
            referencedRelation: "kiosks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_receipts_operator_id_fkey"
            columns: ["operator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_receipts_organisation_id_fkey"
            columns: ["organisation_id"]
            isOneToOne: false
            referencedRelation: "organisations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_receipts_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      identity_verifications: {
        Row: {
          address: string
          created_at: string
          id: string
          proof_path: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          selfie_path: string
          status: Database["public"]["Enums"]["application_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          id?: string
          proof_path: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          selfie_path: string
          status?: Database["public"]["Enums"]["application_status"]
          user_id: string
        }
        Update: {
          address?: string
          created_at?: string
          id?: string
          proof_path?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          selfie_path?: string
          status?: Database["public"]["Enums"]["application_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "identity_verifications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "identity_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk_members: {
        Row: {
          kiosk_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          kiosk_id: string
          user_id: string
        }
        Update: {
          kiosk_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_members_kiosk_id_fkey"
            columns: ["kiosk_id"]
            isOneToOne: false
            referencedRelation: "kiosks"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk_sessions: {
        Row: {
          ended_at: string | null
          expires_at: string
          id: string
          kiosk_id: string
          method: string
          operator_id: string
          patient_id: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          ended_at?: string | null
          expires_at?: string
          id?: string
          kiosk_id: string
          method: string
          operator_id: string
          patient_id: string
          started_at?: string
        }
        Update: {
          ended_at?: string | null
          expires_at?: string
          id?: string
          kiosk_id?: string
          method?: string
          operator_id?: string
          patient_id?: string
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_sessions_kiosk_id_fkey"
            columns: ["kiosk_id"]
            isOneToOne: false
            referencedRelation: "kiosks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kiosk_sessions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosks: {
        Row: {
          active: boolean
          address: string | null
          created_at: string
          id: string
          lat: number | null
          lng: number | null
          name: string
          opening_hours: string | null
          phone: string | null
          state: string | null
          town: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          opening_hours?: string | null
          phone?: string | null
          state?: string | null
          town?: string | null
        }
        Update: {
          active?: boolean
          address?: string | null
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          opening_hours?: string | null
          phone?: string | null
          state?: string | null
          town?: string | null
        }
        Relationships: []
      }
      lab_orders: {
        Row: {
          appointment_id: string
          created_at: string
          doctor_id: string
          id: string
          notes: string | null
          partner_contact: Json | null
          partner_id: string | null
          patient_id: string
          status: Database["public"]["Enums"]["lab_order_status"]
          test_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          created_at?: string
          doctor_id: string
          id?: string
          notes?: string | null
          partner_contact?: Json | null
          partner_id?: string | null
          patient_id: string
          status?: Database["public"]["Enums"]["lab_order_status"]
          test_name: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          doctor_id?: string
          id?: string
          notes?: string | null
          partner_contact?: Json | null
          partner_id?: string | null
          patient_id?: string
          status?: Database["public"]["Enums"]["lab_order_status"]
          test_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_orders_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_orders_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_orders_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_orders_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          kind: string
          read_at: string | null
          ref_id: string
          ref_table: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          ref_id: string
          ref_table: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          ref_id?: string
          ref_table?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organisations: {
        Row: {
          active: boolean
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          kind: string
          name: string
          notes: string | null
          phone: string | null
          state: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          kind: string
          name: string
          notes?: string | null
          phone?: string | null
          state?: string | null
        }
        Update: {
          active?: boolean
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          kind?: string
          name?: string
          notes?: string | null
          phone?: string | null
          state?: string | null
        }
        Relationships: []
      }
      partner_members: {
        Row: {
          partner_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          partner_id: string
          user_id: string
        }
        Update: {
          partner_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_members_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          active: boolean
          address: string | null
          created_at: string
          id: string
          kind: string
          licence_number: string | null
          name: string
          phone: string | null
          state: string | null
          town: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          created_at?: string
          id?: string
          kind: string
          licence_number?: string | null
          name: string
          phone?: string | null
          state?: string | null
          town?: string | null
        }
        Update: {
          active?: boolean
          address?: string | null
          created_at?: string
          id?: string
          kind?: string
          licence_number?: string | null
          name?: string
          phone?: string | null
          state?: string | null
          town?: string | null
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_kobo: number
          appointment_id: string
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          patient_id: string
          provider_reference: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_kobo: number
          appointment_id: string
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          patient_id: string
          provider_reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          amount_kobo?: number
          appointment_id?: string
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          patient_id?: string
          provider_reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          commission_percent: number
          id: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          commission_percent?: number
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          commission_percent?: number
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      prescription_items: {
        Row: {
          days: number | null
          id: string
          instructions: string
          medicine: string
          prescription_id: string
        }
        ComputedFields: never
        Insert: {
          days?: number | null
          id?: string
          instructions: string
          medicine: string
          prescription_id: string
        }
        Update: {
          days?: number | null
          id?: string
          instructions?: string
          medicine?: string
          prescription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescription_items_prescription_id_fkey"
            columns: ["prescription_id"]
            isOneToOne: false
            referencedRelation: "prescriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      prescriptions: {
        Row: {
          advice: string | null
          appointment_id: string
          created_at: string
          diagnosis: string | null
          doctor_id: string
          fulfilment_status: Database["public"]["Enums"]["fulfilment_status"]
          id: string
          partner_contact: Json | null
          partner_id: string | null
          patient_id: string
        }
        ComputedFields: never
        Insert: {
          advice?: string | null
          appointment_id: string
          created_at?: string
          diagnosis?: string | null
          doctor_id: string
          fulfilment_status?: Database["public"]["Enums"]["fulfilment_status"]
          id?: string
          partner_contact?: Json | null
          partner_id?: string | null
          patient_id: string
        }
        Update: {
          advice?: string | null
          appointment_id?: string
          created_at?: string
          diagnosis?: string | null
          doctor_id?: string
          fulfilment_status?: Database["public"]["Enums"]["fulfilment_status"]
          id?: string
          partner_contact?: Json | null
          partner_id?: string | null
          patient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          allergies: string | null
          conditions: string | null
          consent_at: string | null
          consent_version: string | null
          consent_witness: string | null
          created_at: string
          date_of_birth: string | null
          full_name: string
          id: string
          identity_verified_at: string | null
          landu_number: string | null
          language: string
          past_surgeries: string | null
          phone: string | null
          registered_at_kiosk: string | null
          role: Database["public"]["Enums"]["user_role"]
          sex: string | null
          state: string | null
          town: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          allergies?: string | null
          conditions?: string | null
          consent_at?: string | null
          consent_version?: string | null
          consent_witness?: string | null
          created_at?: string
          date_of_birth?: string | null
          full_name?: string
          id: string
          identity_verified_at?: string | null
          landu_number?: string | null
          language?: string
          past_surgeries?: string | null
          phone?: string | null
          registered_at_kiosk?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          sex?: string | null
          state?: string | null
          town?: string | null
        }
        Update: {
          address?: string | null
          allergies?: string | null
          conditions?: string | null
          consent_at?: string | null
          consent_version?: string | null
          consent_witness?: string | null
          created_at?: string
          date_of_birth?: string | null
          full_name?: string
          id?: string
          identity_verified_at?: string | null
          landu_number?: string | null
          language?: string
          past_surgeries?: string | null
          phone?: string | null
          registered_at_kiosk?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          sex?: string | null
          state?: string | null
          town?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_consent_witness_fkey"
            columns: ["consent_witness"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_registered_at_kiosk_fkey"
            columns: ["registered_at_kiosk"]
            isOneToOne: false
            referencedRelation: "kiosks"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_applications: {
        Row: {
          address: string | null
          consent_verification: boolean
          created_at: string
          fee_audio_kobo: number | null
          fee_clinic_kobo: number | null
          fee_video_kobo: number | null
          full_name: string
          id: string
          kind: string
          languages: string[]
          licence_body: string
          licence_number: string
          organisation_name: string | null
          phone: string | null
          provider_type: Database["public"]["Enums"]["provider_type"] | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          specialty: string | null
          state: string | null
          status: Database["public"]["Enums"]["application_status"]
          town: string | null
          user_id: string
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          consent_verification: boolean
          created_at?: string
          fee_audio_kobo?: number | null
          fee_clinic_kobo?: number | null
          fee_video_kobo?: number | null
          full_name: string
          id?: string
          kind: string
          languages?: string[]
          licence_body: string
          licence_number: string
          organisation_name?: string | null
          phone?: string | null
          provider_type?: Database["public"]["Enums"]["provider_type"] | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          specialty?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          town?: string | null
          user_id: string
          years_experience?: number | null
        }
        Update: {
          address?: string | null
          consent_verification?: boolean
          created_at?: string
          fee_audio_kobo?: number | null
          fee_clinic_kobo?: number | null
          fee_video_kobo?: number | null
          full_name?: string
          id?: string
          kind?: string
          languages?: string[]
          licence_body?: string
          licence_number?: string
          organisation_name?: string | null
          phone?: string | null
          provider_type?: Database["public"]["Enums"]["provider_type"] | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          specialty?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          town?: string | null
          user_id?: string
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_applications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_invites: {
        Row: {
          created_at: string
          created_by: string | null
          email: string | null
          full_name: string
          id: string
          mdcn_number: string | null
          note: string | null
          phone: string | null
          specialty: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name: string
          id?: string
          mdcn_number?: string | null
          note?: string | null
          phone?: string | null
          specialty?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          full_name?: string
          id?: string
          mdcn_number?: string | null
          note?: string | null
          phone?: string | null
          specialty?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_devices: {
        Row: {
          created_at: string
          last_seen_at: string
          platform: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_seen_at?: string
          platform: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_seen_at?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      record_findings: {
        Row: {
          created_at: string
          doctor_id: string
          finding: string
          id: string
          record_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doctor_id: string
          finding: string
          id?: string
          record_id: string
        }
        Update: {
          created_at?: string
          doctor_id?: string
          finding?: string
          id?: string
          record_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "record_findings_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "record_findings_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      record_shares: {
        Row: {
          created_at: string
          doctor_id: string
          record_id: string
          seen_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doctor_id: string
          record_id: string
          seen_at?: string | null
        }
        Update: {
          created_at?: string
          doctor_id?: string
          record_id?: string
          seen_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "record_shares_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "record_shares_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
        ]
      }
      records: {
        Row: {
          created_at: string
          dependent_id: string | null
          facility: string | null
          id: string
          kind: Database["public"]["Enums"]["record_kind"]
          lab_order_id: string | null
          patient_id: string
          storage_paths: string[]
          taken_on: string | null
          title: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dependent_id?: string | null
          facility?: string | null
          id?: string
          kind: Database["public"]["Enums"]["record_kind"]
          lab_order_id?: string | null
          patient_id: string
          storage_paths?: string[]
          taken_on?: string | null
          title: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          dependent_id?: string | null
          facility?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["record_kind"]
          lab_order_id?: string | null
          patient_id?: string
          storage_paths?: string[]
          taken_on?: string | null
          title?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "records_dependent_id_fkey"
            columns: ["dependent_id"]
            isOneToOne: false
            referencedRelation: "dependents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "records_lab_order_id_fkey"
            columns: ["lab_order_id"]
            isOneToOne: false
            referencedRelation: "lab_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          appointment_id: string
          created_at: string
          doctor_id: string
          id: string
          patient_id: string
          reason: string
          refer_to: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          created_at?: string
          doctor_id: string
          id?: string
          patient_id: string
          reason: string
          refer_to: string
          urgency?: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          doctor_id?: string
          id?: string
          patient_id?: string
          reason?: string
          refer_to?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      settlements: {
        Row: {
          commission_kobo: number
          created_at: string
          created_by: string
          doctor_id: string
          gross_kobo: number
          id: string
          net_kobo: number
          paid_at: string | null
          paid_reference: string | null
          payment_ids: string[]
          period_end: string
          period_start: string
          status: string
          visits: number
        }
        ComputedFields: never
        Insert: {
          commission_kobo: number
          created_at?: string
          created_by: string
          doctor_id: string
          gross_kobo: number
          id?: string
          net_kobo: number
          paid_at?: string | null
          paid_reference?: string | null
          payment_ids: string[]
          period_end: string
          period_start: string
          status?: string
          visits: number
        }
        Update: {
          commission_kobo?: number
          created_at?: string
          created_by?: string
          doctor_id?: string
          gross_kobo?: number
          id?: string
          net_kobo?: number
          paid_at?: string | null
          paid_reference?: string | null
          payment_ids?: string[]
          period_end?: string
          period_start?: string
          status?: string
          visits?: number
        }
        Relationships: [
          {
            foreignKeyName: "settlements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
        ]
      }
      visit_feedback: {
        Row: {
          appointment_id: string
          comment: string | null
          created_at: string
          doctor_id: string
          patient_id: string
          rating: number
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          comment?: string | null
          created_at?: string
          doctor_id: string
          patient_id: string
          rating: number
        }
        Update: {
          appointment_id?: string
          comment?: string | null
          created_at?: string
          doctor_id?: string
          patient_id?: string
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "visit_feedback_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visit_feedback_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visit_feedback_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      visit_notes: {
        Row: {
          appointment_id: string
          notes: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          notes: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string
          notes?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "visit_notes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      visit_summaries: {
        Row: {
          appointment_id: string
          created_at: string
          follow_up_on: string | null
          patient_summary: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          created_at?: string
          follow_up_on?: string | null
          patient_summary: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          follow_up_on?: string | null
          patient_summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "visit_summaries_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      vitals: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["vital_kind"]
          measured_at: string
          note: string | null
          patient_id: string
          recorded_by: string | null
          value_1: number
          value_2: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["vital_kind"]
          measured_at?: string
          note?: string | null
          patient_id: string
          recorded_by?: string | null
          value_1: number
          value_2?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["vital_kind"]
          measured_at?: string
          note?: string | null
          patient_id?: string
          recorded_by?: string | null
          value_1?: number
          value_2?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vitals_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vitals_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          amount_kobo: number
          created_at: string
          description: string
          id: string
          payment_id: string | null
          wallet_user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_kobo: number
          created_at?: string
          description: string
          id?: string
          payment_id?: string | null
          wallet_user_id: string
        }
        Update: {
          amount_kobo?: number
          created_at?: string
          description?: string
          id?: string
          payment_id?: string | null
          wallet_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_wallet_user_id_fkey"
            columns: ["wallet_user_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["user_id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance_kobo: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_kobo?: number
          user_id: string
        }
        Update: {
          balance_kobo?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_access_log: {
        Args: { p_limit?: number }
        Returns: {
          at: string
          detail: string
          kind: string
          what: string
          who: string
        }[]
      }
      admin_cancel_appointment: {
        Args: { p_appointment: string; p_reason: string }
        Returns: undefined
      }
      admin_create_settlements: {
        Args: { p_from: string; p_to: string }
        Returns: number
      }
      admin_list_appointments: {
        Args: {
          p_from?: string
          p_limit?: number
          p_status?: string
          p_to?: string
        }
        Returns: {
          created_at: string
          doctor: string
          fee_kobo: number
          hub: string
          id: string
          mode: string
          patient: string
          payment_id: string
          payment_method: string
          payment_status: string
          starts_at: string
          status: string
        }[]
      }
      admin_list_complaints: {
        Args: { p_status?: string }
        Returns: {
          appointment_id: string
          category: string
          created_at: string
          doctor: string
          id: string
          message: string
          payment_id: string
          payment_kobo: number
          payment_status: string
          person: string
          person_email: string
          refunded: boolean
          resolution: string
          status: string
          visit_at: string
        }[]
      }
      admin_list_doctors: {
        Args: Record<PropertyKey, never>
        Returns: {
          accepting_now: boolean
          cancelled: number
          complaints: number
          created_at: string
          display_name: string
          email: string
          fee_audio_kobo: number
          fee_video_kobo: number
          id: string
          licence_body: string
          mdcn_number: string
          no_shows: number
          phone: string
          provider_type: string
          rating: number
          ratings: number
          specialty: string
          verified: boolean
          visits_completed: number
        }[]
      }
      admin_list_hubs: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          cash_30d_kobo: number
          checkins_30d: number
          checkins_today: number
          created_at: string
          id: string
          name: string
          operators: number
          phone: string
          registrations_30d: number
          sponsored_30d: number
          state: string
          town: string
          visits_30d: number
        }[]
      }
      admin_list_incidents: {
        Args: { p_status?: string }
        Returns: {
          appointment_id: string
          category: string
          created_at: string
          description: string
          doctor: string
          id: string
          outcome: string
          reported_by: string
          reporter_role: string
          severity: string
          status: string
          visit_at: string
        }[]
      }
      admin_list_organisations: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          contact_name: string
          created_at: string
          email: string
          id: string
          kind: string
          name: string
          notes: string
          phone: string
          sponsored_kobo: number
          sponsored_visits: number
          state: string
        }[]
      }
      admin_list_people: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_role?: string
          p_search?: string
        }
        Returns: {
          created_at: string
          email: string
          full_name: string
          id: string
          identity_verified: boolean
          landu_number: string
          last_sign_in_at: string
          phone: string
          registered_at_hub: string
          role: string
          state: string
          total: number
          town: string
        }[]
      }
      admin_list_referrals: {
        Args: { p_from?: string }
        Returns: {
          created_at: string
          doctor: string
          id: string
          patient: string
          patient_state: string
          refer_to: string
          urgency: string
        }[]
      }
      admin_list_settlements: {
        Args: Record<PropertyKey, never>
        Returns: {
          commission_kobo: number
          created_at: string
          doctor: string
          gross_kobo: number
          id: string
          net_kobo: number
          paid_at: string
          paid_reference: string
          period_end: string
          period_start: string
          status: string
          visits: number
        }[]
      }
      admin_mark_settlement_paid: {
        Args: { p_reference: string; p_settlement: string }
        Returns: undefined
      }
      admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_refund_payment: {
        Args: { p_complaint?: string; p_payment: string; p_reason: string }
        Returns: undefined
      }
      admin_report: { Args: { p_from: string; p_to: string }; Returns: Json }
      admin_save_organisation: {
        Args: {
          p_active: boolean
          p_contact: string
          p_email: string
          p_id: string
          p_kind: string
          p_name: string
          p_notes: string
          p_phone: string
          p_state: string
        }
        Returns: string
      }
      admin_set_commission: { Args: { p_percent: number }; Returns: undefined }
      admin_set_doctor_status: {
        Args: { p_doctor: string; p_note?: string; p_verified: boolean }
        Returns: undefined
      }
      admin_set_hub_active: {
        Args: { p_active: boolean; p_hub: string; p_note?: string }
        Returns: undefined
      }
      admin_set_hub_details: {
        Args: {
          p_address: string
          p_hours: string
          p_hub: string
          p_lat: number
          p_lng: number
          p_phone: string
        }
        Returns: undefined
      }
      admin_settlement_preview: {
        Args: { p_from: string; p_to: string }
        Returns: {
          commission_kobo: number
          doctor: string
          doctor_id: string
          gross_kobo: number
          net_kobo: number
          visits: number
        }[]
      }
      admin_update_complaint: {
        Args: { p_id: string; p_resolution?: string; p_status: string }
        Returns: undefined
      }
      admin_update_incident: {
        Args: { p_id: string; p_outcome?: string; p_status: string }
        Returns: undefined
      }
      booked_slots: {
        Args: { p_doctor: string; p_from: string; p_to: string }
        Returns: string[]
      }
      cancel_appointment: {
        Args: { p_appointment: string }
        Returns: undefined
      }
      dismiss_follow_up: { Args: { p_id: string }; Returns: undefined }
      doctor_add_follow_up: {
        Args: { p_appointment: string; p_due_on: string; p_note?: string }
        Returns: string
      }
      doctor_update_visit: {
        Args: {
          p_appointment: string
          p_status: Database["public"]["Enums"]["appointment_status"]
        }
        Returns: undefined
      }
      hub_add_result: {
        Args: { p_lab_order: string; p_session: string; p_title: string }
        Returns: {
          patient_id: string
          record_id: string
        }[]
      }
      hub_attach_result: {
        Args: {
          p_lab_order: string
          p_paths: string[]
          p_record: string
          p_session: string
        }
        Returns: undefined
      }
      hub_book_visit: {
        Args: {
          p_doctor: string
          p_mode: Database["public"]["Enums"]["visit_mode"]
          p_session: string
          p_starts_at?: string
        }
        Returns: Json
      }
      hub_can_call: { Args: { p_appointment: string }; Returns: boolean }
      hub_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      hub_finish_registration: {
        Args: {
          p_consent_version: string
          p_date_of_birth: string
          p_full_name: string
          p_language: string
          p_operator: string
          p_patient: string
          p_pin: string
          p_sex: string
          p_state: string
          p_town: string
        }
        Returns: Json
      }
      hub_queue_join: {
        Args: {
          p_mode: Database["public"]["Enums"]["visit_mode"]
          p_reason: string
          p_session: string
        }
        Returns: string
      }
      hub_receipts_today: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_kobo: number
          created_at: string
          method: string
          operator: string
          patient: string
          receipt_no: string
          sponsor: string
        }[]
      }
      hub_record_vitals: {
        Args: {
          p_kind: Database["public"]["Enums"]["vital_kind"]
          p_note?: string
          p_session: string
          p_value_1: number
          p_value_2?: number
        }
        Returns: string
      }
      hub_take_payment: {
        Args: {
          p_appointment: string
          p_method: string
          p_session: string
          p_sponsor?: string
        }
        Returns: Json
      }
      hub_whoami: { Args: Record<PropertyKey, never>; Returns: Json }
      kiosk_checkin: {
        Args: { p_card?: string; p_code: string; p_method: string }
        Returns: Json
      }
      kiosk_current: {
        Args: Record<PropertyKey, never>
        Returns: {
          age: number
          expires_at: string
          full_name: string
          landu_number: string
          patient_id: string
          session_id: string
          sex: string
          tests: Json
          upcoming: Json
        }[]
      }
      kiosk_end_session: { Args: { p_session: string }; Returns: undefined }
      list_provider_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          full_name: string
          id: string
          mdcn_number: string
          note: string
          phone: string
          progress: string
          specialty: string
        }[]
      }
      mark_notifications_read: { Args: { p_id?: string }; Returns: undefined }
      my_checkin_code: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          expires_at: string
        }[]
      }
      my_follow_ups: {
        Args: Record<PropertyKey, never>
        Returns: {
          doctor: string
          doctor_id: string
          due_on: string
          id: string
          note: string
          status: string
          visit_at: string
        }[]
      }
      my_invite: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          mdcn_number: string
          phone: string
          specialty: string
        }[]
      }
      my_kiosk_checkins: {
        Args: Record<PropertyKey, never>
        Returns: {
          ended_at: string
          expires_at: string
          kiosk: string
          method: string
          started_at: string
          town: string
        }[]
      }
      partner_add_result: {
        Args: { p_lab_order: string; p_title: string }
        Returns: {
          patient_id: string
          record_id: string
        }[]
      }
      partner_attach_result: {
        Args: { p_lab_order: string; p_paths: string[]; p_record: string }
        Returns: undefined
      }
      partner_update_order: {
        Args: { p_id: string; p_kind: string; p_status: string }
        Returns: undefined
      }
      pay_with_wallet: { Args: { p_appointment: string }; Returns: string }
      public_health_hubs: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          id: string
          lat: number
          lng: number
          name: string
          opening_hours: string
          phone: string
          state: string
          town: string
        }[]
      }
      push_hook_secret_ok: { Args: { p_secret: string }; Returns: boolean }
      queue_cancel: { Args: Record<PropertyKey, never>; Returns: undefined }
      queue_join: {
        Args: {
          p_mode: Database["public"]["Enums"]["visit_mode"]
          p_reason: string
        }
        Returns: string
      }
      queue_status: { Args: { p_patient?: string }; Returns: Json }
      queue_take: { Args: { p_id: string }; Returns: string }
      queue_waiting: {
        Args: Record<PropertyKey, never>
        Returns: {
          age: number
          at_hub: string
          first_name: string
          id: string
          mode: string
          reason: string
          sex: string
          waited_minutes: number
        }[]
      }
      record_consent: { Args: { p_version: string }; Returns: undefined }
      register_push_device: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      report_incident: {
        Args: {
          p_appointment?: string
          p_category: string
          p_description: string
          p_severity: string
        }
        Returns: string
      }
      review_application: {
        Args: { p_application: string; p_approve: boolean; p_note: string }
        Returns: undefined
      }
      review_deletion: {
        Args: { p_approve: boolean; p_id: string; p_note: string }
        Returns: undefined
      }
      review_identity: {
        Args: { p_approve: boolean; p_id: string; p_note: string }
        Returns: undefined
      }
      send_to_partner: {
        Args: { p_id: string; p_kind: string; p_partner: string }
        Returns: undefined
      }
      submit_complaint: {
        Args: { p_appointment?: string; p_category: string; p_message: string }
        Returns: string
      }
      submit_feedback: {
        Args: { p_appointment: string; p_comment?: string; p_rating: number }
        Returns: undefined
      }
      unregister_push_device: { Args: { p_token: string }; Returns: undefined }
    }
    Enums: {
      application_status: "pending" | "approved" | "rejected"
      appointment_status:
        | "pending_payment"
        | "confirmed"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "no_show"
      fulfilment_status: "not_sent" | "sent" | "ready" | "dispensed"
      lab_order_status:
        | "ordered"
        | "sent"
        | "sample_taken"
        | "result_ready"
        | "cancelled"
      payment_method:
        | "wallet"
        | "transfer"
        | "ussd"
        | "card"
        | "agent"
        | "sponsor"
      payment_status: "pending" | "held" | "released" | "refunded" | "failed"
      provider_type:
        | "doctor"
        | "pharmacist"
        | "nurse"
        | "lab_scientist"
        | "physiotherapist"
        | "psychologist"
        | "community_health_worker"
      record_kind: "lab" | "xray" | "ultrasound" | "ct" | "other"
      user_role: "patient" | "doctor" | "admin" | "partner" | "kiosk"
      visit_mode: "video" | "audio" | "clinic"
      vital_kind:
        | "blood_pressure"
        | "blood_sugar"
        | "weight"
        | "temperature"
        | "pulse"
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
    Enums: {
      application_status: ["pending", "approved", "rejected"],
      appointment_status: [
        "pending_payment",
        "confirmed",
        "in_progress",
        "completed",
        "cancelled",
        "no_show",
      ],
      fulfilment_status: ["not_sent", "sent", "ready", "dispensed"],
      lab_order_status: [
        "ordered",
        "sent",
        "sample_taken",
        "result_ready",
        "cancelled",
      ],
      payment_method: [
        "wallet",
        "transfer",
        "ussd",
        "card",
        "agent",
        "sponsor",
      ],
      payment_status: ["pending", "held", "released", "refunded", "failed"],
      provider_type: [
        "doctor",
        "pharmacist",
        "nurse",
        "lab_scientist",
        "physiotherapist",
        "psychologist",
        "community_health_worker",
      ],
      record_kind: ["lab", "xray", "ultrasound", "ct", "other"],
      user_role: ["patient", "doctor", "admin", "partner", "kiosk"],
      visit_mode: ["video", "audio", "clinic"],
      vital_kind: [
        "blood_pressure",
        "blood_sugar",
        "weight",
        "temperature",
        "pulse",
      ],
    },
  },
} as const

