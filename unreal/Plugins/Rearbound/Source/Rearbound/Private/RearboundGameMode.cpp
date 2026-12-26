#include "RearboundGameMode.h"
#include "BikePawn.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"

namespace
{
	const FLinearColor White(1, 1, 1, 0.95f), Grey(1, 1, 1, 0.55f), Silver(0.72f, 0.75f, 0.8f, 1), Hot(1, 0.25f, 0.15f, 1), Black(0.004f, 0.004f, 0.005f, 0.86f);
	FString Words(const std::string& Text) { return FString(UTF8_TO_TCHAR(Text.c_str())); }
}

ARearboundGameMode::ARearboundGameMode()
{
	DefaultPawnClass = ABikePawn::StaticClass();
	HUDClass = ARearboundHUD::StaticClass();
}

void ARearboundHUD::DrawHUD()
{
	Super::DrawHUD();
	const ABikePawn* Pawn = Cast<ABikePawn>(GetOwningPawn());
	if (!Pawn || !Canvas || !GEngine) return;
	const float Size = Canvas->ClipY / 1080.f;
	UFont* Font = GEngine->GetLargeFont();
	if (!Pawn->Missing.IsEmpty()) { DrawText(Pawn->Missing, Hot, 36 * Size, 36 * Size, Font, 1.4f * Size); return; }
	const rb::World* World = Pawn->GetWorldOfHis();
	Places.Reset();
	if (!World) return;
	if (World->at == rb::World::At::Title || World->at == rb::World::At::Menu) DrawMenu(*Pawn, Font, Size);
	else if (World->at == rb::World::At::Riding) DrawRide(*Pawn, Font, Size);
	else DrawText(World->at == rb::World::At::Photo ? TEXT("Photo   A D round   W S up and down   E Q nearer and further   P back") : TEXT("Replay   left right along   up down camera   Enter stop   R back"), Grey, 36 * Size, Canvas->ClipY - 48 * Size, Font, Size);
	DrawPads(*Pawn, Font, Size);
}

float ARearboundHUD::Wrap(const FString& Text, const FLinearColor& Colour, float Left, float Top, float Wide, UFont* Font, float Scale)
{
	TArray<FString> Parts;
	Text.ParseIntoArray(Parts, TEXT(" "), false);
	FString Line;
	const float Down = 22 * Scale;
	for (const FString& Part : Parts)
	{
		const FString Longer = Line.IsEmpty() ? Part : Line + TEXT(" ") + Part;
		float Across = 0, High = 0;
		GetTextSize(Longer, Across, High, Font, Scale);
		if (Across > Wide && !Line.IsEmpty()) { DrawText(Line, Colour, Left, Top, Font, Scale); Top += Down; Line = Part; }
		else Line = Longer;
	}
	if (!Line.IsEmpty()) DrawText(Line, Colour, Left, Top, Font, Scale);
	return Top + Down;
}

void ARearboundHUD::DrawMenu(const ABikePawn& Pawn, UFont* Font, float Size)
{
	const rb::World& World = *Pawn.GetWorldOfHis();
	const float Left = 70 * Size, Wide = FMath::Min(620 * Size, Canvas->ClipX - 2 * Left);
	DrawRect(Black, 0, 0, Left * 1.5f + Wide, Canvas->ClipY);
	DrawRect(Silver, Left * 1.5f + Wide, 0, 2 * Size, Canvas->ClipY);
	float Y = 90 * Size;
	DrawText(Words(World.title), White, Left, Y, Font, 3.4f * Size);
	Y += 100 * Size;
	for (const std::string& Line : World.talk) Y = Line.empty() ? Y + 14 * Size : Wrap(Words(Line), Silver, Left, Y, Wide, Font, 1.35f * Size) + 6 * Size;
	if (!World.talk.empty()) Y += 24 * Size;
	// The rows that fit, with the chosen one among them.
	const float High = 46 * Size;
	const int32 Count = static_cast<int32>(World.rows.size()), Fits = FMath::Max(3, FMath::FloorToInt32((Canvas->ClipY - Y - 60 * Size) / High)), First = FMath::Clamp(World.row - Fits / 2, 0, FMath::Max(0, Count - Fits));
	FirstPlace = First;
	for (int32 Index = First; Index < FMath::Min(Count, First + Fits); ++Index, Y += High)
	{
		const rb::Row& Row = World.rows[Index];
		Places.Add(FVector4f(Left - 14 * Size, Y, Left + Wide + 14 * Size, Y + High));
		if (Row.head) { DrawText(Words(Row.text), Grey, Left, Y + 14 * Size, Font, 1.1f * Size); continue; }
		const bool bOn = Index == World.row;
		if (bOn) DrawRect(Silver, Left - 14 * Size, Y, Wide + 28 * Size, High - 6 * Size);
		const FLinearColor Ink = bOn ? FLinearColor(0.01f, 0.01f, 0.012f, 1) : Row.can ? White : Grey;
		float In = 0;
		if (Row.colour) { DrawRect(FLinearColor(FColor(Row.colour >> 16 & 255, Row.colour >> 8 & 255, Row.colour & 255)), Left, Y + 9 * Size, 22 * Size, 22 * Size); In = 36 * Size; }
		DrawText(Words(Row.text), Ink, Left + In, Y + 7 * Size, Font, 1.45f * Size);
		float Across = 0, Tall = 0;
		const FString Note = Words(Row.note);
		GetTextSize(Note, Across, Tall, Font, 1.2f * Size);
		DrawText(Note, Ink, Left + Wide - Across, Y + 10 * Size, Font, 1.2f * Size);
	}
	if (Pawn.SaidFor < 2.f) DrawText(Pawn.Said, Pawn.bSaidLoud ? Hot : White, Left, Canvas->ClipY - 50 * Size, Font, 1.3f * Size);
}

void ARearboundHUD::DrawRide(const ABikePawn& Pawn, UFont* Font, float Size)
{
	const rb::World& World = *Pawn.GetWorldOfHis();
	const rb::RideGame& Game = World.game;
	const rb::RideState& Ride = Game.ride.S;
	const float Left = 36 * Size;
	// 3 units to a metre, 2.237 mph to a metre a second.
	DrawText(FString::Printf(TEXT("%d mph"), FMath::RoundToInt32(Ride.speed / rb::Units * 2.237)), White, Left, 30 * Size, Font, 2.2f * Size);
	if (Game.score.active) DrawText(FString::Printf(TEXT("$%d  x%d  %.1fs"), FMath::FloorToInt32(Game.score.cash), Game.score.multiplier(), Game.score.time), White, Left, 76 * Size, Font, 1.5f * Size);
	else DrawText(FString::Printf(TEXT("$%d   best %.1fs"), FMath::FloorToInt32(Game.cash), Game.best), Grey, Left, 76 * Size, Font, 1.3f * Size);
	// What nitro and slow motion run on, and under it his balance: the mark is the bike, the middle is the balance point.
	const float Wide = 220 * Size;
	DrawRect(FLinearColor(1, 1, 1, 0.16f), Left, 108 * Size, Wide, 5 * Size);
	DrawRect(Game.nitro > 0.1 ? FLinearColor(0.2f, 0.6f, 1, 1) : Silver, Left, 108 * Size, Wide * static_cast<float>(World.flow), 5 * Size);
	if (!Game.crashed && Ride.air <= 0 && Ride.rel > 0.12)
	{
		const float At = FMath::Clamp(static_cast<float>(Ride.rel / FMath::Max(Ride.balance, 0.1)) * 0.5f, 0.f, 1.f), Top = 126 * Size;
		DrawRect(FLinearColor(1, 1, 1, 0.22f), Left, Top, Wide, 4 * Size);
		DrawRect(Grey, Left + Wide / 2 - Size, Top - 4 * Size, 2 * Size, 12 * Size);
		DrawRect(At > 0.68f ? Hot : White, Left + Wide * At - 3 * Size, Top - 5 * Size, 6 * Size, 14 * Size);
	}
	float Y = 146 * Size;
	const FString Line = Words(World.line());
	if (!Line.IsEmpty())
	{
		DrawText(World.lineLeft() < 1e8 ? FString::Printf(TEXT("%s   %d:%02d"), *Line, FMath::FloorToInt32(World.lineLeft() / 60), FMath::FloorToInt32(World.lineLeft()) % 60) : Line, Game.chased() ? Hot : White, Left, Y, Font, 1.35f * Size);
		Y += 30 * Size;
	}
	if (Pawn.SaidFor < 2.2f) { FLinearColor Colour = Pawn.bSaidLoud ? Hot : White; Colour.A = FMath::Clamp((2.2f - Pawn.SaidFor) * 2, 0.f, 1.f); DrawText(Pawn.Said, Colour, Left, Y, Font, 1.4f * Size); }
}

int32 ARearboundHUD::RowAt(float X, float Y) const
{
	for (int32 Index = 0; Index < Places.Num(); ++Index) if (X >= Places[Index].X && X <= Places[Index].Z && Y >= Places[Index].Y && Y < Places[Index].W) return FirstPlace + Index;
	return INDEX_NONE;
}

// A ring, as a many-sided line: the canvas has no circles of its own.
void ARearboundHUD::DrawRound(float X, float Y, float Round, const FLinearColor& Colour)
{
	constexpr int32 Sides = 28;
	for (int32 Side = 0; Side < Sides; ++Side)
	{
		const float From = 2 * UE_PI * Side / Sides, To = 2 * UE_PI * (Side + 1) / Sides;
		DrawLine(X + Round * FMath::Cos(From), Y + Round * FMath::Sin(From), X + Round * FMath::Cos(To), Y + Round * FMath::Sin(To), Colour, FMath::Max(1.f, Canvas->ClipY / 400.f));
	}
}

// The buttons, only once there has been a finger on the screen.
void ARearboundHUD::DrawPads(const ABikePawn& Pawn, UFont* Font, float Size)
{
	const rb::Touch& Touch = Pawn.GetTouch();
	if (!Touch.on) return;
	const float High = Canvas->ClipY;
	for (const rb::Pad& Pad : Touch.pads)
	{
		const float X = static_cast<float>(Pad.x) * High, Y = static_cast<float>(Pad.y) * High, Round = static_cast<float>(Pad.r) * High, Scale = Size * (Pad.r > 0.08 ? 1.5f : 0.95f);
		const FLinearColor Ink = Pad.down ? White : Grey;
		DrawRound(X, Y, Round, Ink);
		const FString Name = Words(Pad.name);
		float Across = 0, Tall = 0;
		GetTextSize(Name, Across, Tall, Font, Scale);
		DrawText(Name, Ink, X - Across / 2, Y - Tall / 2, Font, Scale);
	}
	if (!Touch.stick) return;
	DrawRound(static_cast<float>(Touch.sx) * High, static_cast<float>(Touch.sy) * High, 0.13f * High, Grey);
	DrawRound(static_cast<float>(Touch.sx + Touch.kx * 0.13) * High, static_cast<float>(Touch.sy + Touch.ky * 0.13) * High, 0.055f * High, White);
}
