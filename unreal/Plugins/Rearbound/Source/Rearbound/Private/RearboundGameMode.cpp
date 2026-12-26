#include "RearboundGameMode.h"
#include "BikePawn.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"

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
	const float Size = Canvas->ClipY / 1080.f, Left = 36 * Size;
	UFont* Font = GEngine->GetLargeFont();
	const FLinearColor White(1, 1, 1, 0.95f), Grey(1, 1, 1, 0.6f), Hot(1, 0.25f, 0.15f, 1);
	if (!Pawn->Missing.IsEmpty()) { DrawText(Pawn->Missing, Hot, Left, 36 * Size, Font, 1.4f * Size); return; }
	const rb::RideGame* Game = Pawn->GetGame();
	if (!Game) return;
	const rb::RideState& Ride = Game->ride.S;
	// 3 units to a metre, 2.237 mph to a metre a second.
	DrawText(FString::Printf(TEXT("%d mph"), FMath::RoundToInt(Ride.speed / rb::Units * 2.237)), White, Left, 30 * Size, Font, 2.2f * Size);
	if (Game->score.active) DrawText(FString::Printf(TEXT("$%d  x%d  %.1fs"), FMath::FloorToInt(Game->score.cash), Game->score.multiplier(), Game->score.time), White, Left, 76 * Size, Font, 1.5f * Size);
	else if (Pawn->GetSave()) DrawText(FString::Printf(TEXT("$%d   best %.1fs"), FMath::FloorToInt(Game->cash), Game->best), Grey, Left, 76 * Size, Font, 1.3f * Size);
	// His balance: the mark is where the bike is, the middle is the balance point.
	if (!Game->crashed && Ride.air <= 0 && Ride.rel > 0.12)
	{
		const float Wide = 220 * Size, At = FMath::Clamp(static_cast<float>(Ride.rel / FMath::Max(Ride.balance, 0.1)) * 0.5f, 0.f, 1.f), Top = 112 * Size;
		DrawRect(FLinearColor(1, 1, 1, 0.22f), Left, Top, Wide, 4 * Size);
		DrawRect(Grey, Left + Wide / 2 - Size, Top - 4 * Size, 2 * Size, 12 * Size);
		DrawRect(At > 0.68f ? Hot : White, Left + Wide * At - 3 * Size, Top - 5 * Size, 6 * Size, 14 * Size);
	}
	if (Pawn->SaidFor < 2.2f) { FLinearColor Colour = Pawn->bSaidLoud ? Hot : White; Colour.A = FMath::Clamp((2.2f - Pawn->SaidFor) * 2, 0.f, 1.f); DrawText(Pawn->Said, Colour, Left, 134 * Size, Font, 1.4f * Size); }
	if (Pawn->Riding < 14)
	{
		static const TCHAR* const Lines[] = { TEXT("W gas   S brake   A D steer   Space lean back   Shift lean forward"), TEXT("J K L H U I O Y  tricks, in a wheelie or in the air"), TEXT("C camera   V first person   B bike   N motor   T riding help   M music") };
		float Y = Canvas->ClipY - 120 * Size;
		for (const TCHAR* Line : Lines) { DrawText(Line, Grey, Left, Y, Font, 1.1f * Size); Y += 28 * Size; }
	}
}
