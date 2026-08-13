export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type EventStatus = 'pending' | 'live' | 'completed'
export type CheckinStatus = 'pending' | 'checked_in'
export type CertType = 'first_place' | 'second_place' | 'third_place' | 'participation'
export type UserRole = 'admin' | 'organizer' | 'judge' | 'desk_volunteer' | 'candidate'

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string
          role: UserRole
          candidate_id: string | null
          created_at: string
        }
        Insert: {
          id: string
          email: string
          full_name: string
          role?: UserRole
          candidate_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string
          role?: UserRole
          candidate_id?: string | null
          created_at?: string
        }
      }
      teams: {
        Row: {
          id: string
          name: string
          code: string
          color_hex: string
          logo_url: string | null
          total_points: number
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          code: string
          color_hex?: string
          logo_url?: string | null
          total_points?: number
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          code?: string
          color_hex?: string
          logo_url?: string | null
          total_points?: number
          created_at?: string
        }
      }
      candidates: {
        Row: {
          id: string
          registration_no: string
          name: string
          team_id: string
          class_grade: string | null
          qr_hash: string
          total_points: number
          created_at: string
        }
        Insert: {
          id?: string
          registration_no: string
          name: string
          team_id: string
          class_grade?: string | null
          qr_hash?: string
          total_points?: number
          created_at?: string
        }
        Update: {
          id?: string
          registration_no?: string
          name?: string
          team_id?: string
          class_grade?: string | null
          qr_hash?: string
          total_points?: number
          created_at?: string
        }
      }
      events: {
        Row: {
          id: string
          name: string
          category: string
          venue: string
          scheduled_time: string
          max_judges: number
          status: EventStatus
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          category?: string
          venue: string
          scheduled_time: string
          max_judges?: number
          status?: EventStatus
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          category?: string
          venue?: string
          scheduled_time?: string
          max_judges?: number
          status?: EventStatus
          created_at?: string
        }
      }
      event_candidates: {
        Row: {
          id: string
          event_id: string
          candidate_id: string
          checkin_status: CheckinStatus
          checked_in_at: string | null
          rank: number | null
          points_awarded: number
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          candidate_id: string
          checkin_status?: CheckinStatus
          checked_in_at?: string | null
          rank?: number | null
          points_awarded?: number
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          candidate_id?: string
          checkin_status?: CheckinStatus
          checked_in_at?: string | null
          rank?: number | null
          points_awarded?: number
          created_at?: string
        }
      }
      scores: {
        Row: {
          id: string
          event_id: string
          candidate_id: string
          judge_id: string
          points_awarded: number
          criteria_breakdown: Json
          feedback: string | null
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          candidate_id: string
          judge_id: string
          points_awarded: number
          criteria_breakdown?: Json
          feedback?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          candidate_id?: string
          judge_id?: string
          points_awarded?: number
          criteria_breakdown?: Json
          feedback?: string | null
          created_at?: string
        }
      }
      certificates: {
        Row: {
          id: string
          candidate_id: string
          event_id: string
          certificate_type: CertType
          certificate_number: string
          pdf_url: string | null
          issued_at: string
        }
        Insert: {
          id?: string
          candidate_id: string
          event_id: string
          certificate_type: CertType
          certificate_number?: string
          pdf_url?: string | null
          issued_at?: string
        }
        Update: {
          id?: string
          candidate_id?: string
          event_id?: string
          certificate_type?: CertType
          certificate_number?: string
          pdf_url?: string | null
          issued_at?: string
        }
      }
    }
  }
}
