export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type EventStatus = 'pending' | 'live' | 'completed'
export type CheckinStatus = 'pending' | 'checked_in'
export type EventBucket = 'HI_ZONE_CAMPUS' | 'HI_ZONE_INTER' | 'D_ZONE' | 'P_ZONE' | 'GENERAL'
export type CompetitionSection = 'Hizone' | 'Pzone' | 'Dzone'
export type CertType = 'first_place' | 'second_place' | 'third_place' | 'participation'
export type UserRole = 'admin' | 'organizer' | 'judge' | 'desk_volunteer' | 'candidate'
export type PrizeStatus = 'Pending' | 'Achieved' | 'Claimed'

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
          house_code: string
          passcode: string
          team_index: number
          color_hex: string
          logo_symbol: string | null
          logo_url: string | null
          zone: string
          participating_zones: string[]
          zone_points: Json
          total_points: number
          gold_count: number
          silver_count: number
          bronze_count: number
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          code: string
          house_code: string
          passcode: string
          team_index?: number
          color_hex?: string
          logo_symbol?: string | null
          logo_url?: string | null
          zone?: string
          participating_zones?: string[]
          zone_points?: Json
          total_points?: number
          gold_count?: number
          silver_count?: number
          bronze_count?: number
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          code?: string
          house_code?: string
          passcode?: string
          team_index?: number
          color_hex?: string
          logo_symbol?: string | null
          logo_url?: string | null
          zone?: string
          participating_zones?: string[]
          zone_points?: Json
          total_points?: number
          gold_count?: number
          silver_count?: number
          bronze_count?: number
          created_at?: string
        }
      }
      candidates: {
        Row: {
          id: string
          chest_number: string
          name: string
          team_id: string | null
          team_name: string | null
          team_color: string | null
          class_grade: string | null
          qr_hash: string
          total_points: number
          created_at: string
        }
        Insert: {
          id?: string
          chest_number: string
          name: string
          team_id?: string | null
          team_name?: string | null
          team_color?: string | null
          class_grade?: string | null
          qr_hash?: string
          total_points?: number
          created_at?: string
        }
        Update: {
          id?: string
          chest_number?: string
          name?: string
          team_id?: string | null
          team_name?: string | null
          team_color?: string | null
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
          bucket: EventBucket
          venue: string
          scheduled_time: string
          max_judges: number
          status: EventStatus
          enrolled_count: number
          is_announced?: boolean
          announced_at?: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          category?: string
          bucket?: EventBucket
          venue: string
          scheduled_time: string
          max_judges?: number
          status?: EventStatus
          enrolled_count?: number
          is_announced?: boolean
          announced_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          category?: string
          bucket?: EventBucket
          venue?: string
          scheduled_time?: string
          max_judges?: number
          status?: EventStatus
          enrolled_count?: number
          is_announced?: boolean
          announced_at?: string | null
          created_at?: string
        }
      }
      event_candidates: {
        Row: {
          id: string
          event_id: string
          candidate_id: string | null
          candidate_name: string
          team_name: string
          team_color: string
          checkin_status: CheckinStatus
          checked_in_at: string | null
          rank: number | null
          points_awarded: number
          avg_score: number | null
          chest_number: string
          section: CompetitionSection
          secret_code: string | null
          created_at: string
        }
        Insert: {
          id?: string
          event_id: string
          candidate_id?: string | null
          candidate_name: string
          team_name: string
          team_color?: string
          checkin_status?: CheckinStatus
          checked_in_at?: string | null
          rank?: number | null
          points_awarded?: number
          avg_score?: number | null
          chest_number: string
          section: CompetitionSection
          secret_code?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          event_id?: string
          candidate_id?: string | null
          candidate_name?: string
          team_name?: string
          team_color?: string
          checkin_status?: CheckinStatus
          checked_in_at?: string | null
          rank?: number | null
          points_awarded?: number
          avg_score?: number | null
          chest_number?: string
          section?: CompetitionSection
          secret_code?: string | null
          created_at?: string
        }
      }
      prize_claims: {
        Row: {
          id: string
          candidate_id: string | null
          candidate_name: string
          team_name: string
          team_color: string
          total_points: number
          prize_tier: string
          status: PrizeStatus
          updated_at: string
        }
        Insert: {
          id?: string
          candidate_id?: string | null
          candidate_name: string
          team_name: string
          team_color?: string
          total_points?: number
          prize_tier: string
          status?: PrizeStatus
          updated_at?: string
        }
        Update: {
          id?: string
          candidate_id?: string | null
          candidate_name?: string
          team_name?: string
          team_color?: string
          total_points?: number
          prize_tier?: string
          status?: PrizeStatus
          updated_at?: string
        }
      }
    }
  }
}
