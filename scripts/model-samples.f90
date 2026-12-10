program model_samples
  use Machine, only: kind_noahmp
  use ConstantDefineMod, only: ConstFreezePoint
  use NoahmpVarType, only: noahmp_type
  use SnowCoverGroundNiu07Mod, only: SnowCoverGroundNiu07
  use SnowCoverGroundAR25Mod, only: SnowCoverGroundAR25
  use SnowpackCompactionMod, only: SnowpackCompaction
  use SnowpackCompactionAR24Mod, only: SnowpackCompactionAR24
  use SnowAgingBatsMod, only: SnowAgingBats
  use SnowAlbedoBatsMod, only: SnowAlbedoBats
  use SnowAlbedoClassMod, only: SnowAlbedoClass
  use AtmosForcingMod, only: ProcessAtmosForcing
  implicit none

  call sample_cover()
  call sample_compaction()
  call sample_albedo()
  call sample_phase()

contains

  subroutine sample_cover()
    type(noahmp_type) :: column
    integer, parameter :: densities(*) = [100, 250, 400], grid_spacings(*) = [1, 10, 30]
    integer :: i, j, depth_cm
    real(kind_noahmp) :: standard

    ! Grasslands (class 10) in the MODIS vegetation table. AR25 parameters are global.
    column%water%param%SnowMeltFac = 2.00
    column%water%param%SnowCoverFac = 0.020
    column%water%param%SnowCoverM1AR25 = 0.9713
    column%water%param%SnowCoverM2AR25 = 0.7436
    column%water%param%SnowCoverFac1AR25 = 0.0062
    column%water%param%SnowCoverFac2AR25 = 0.0555
    do i = 1, size(densities)
      do j = 1, size(grid_spacings)
        column%config%domain%GridSize = grid_spacings(j) * 1000.0
        do depth_cm = 0, 60
          column%water%state%SnowDepth = depth_cm / 100.0
          column%water%state%SnowWaterEquiv = column%water%state%SnowDepth * densities(i)
          call SnowCoverGroundNiu07(column)
          standard = column%water%state%SnowCoverFrac
          call SnowCoverGroundAR25(column)
          write (*, *) 'cover ', densities(i), grid_spacings(j), depth_cm, standard, column%water%state%SnowCoverFrac
        end do
      end do
    end do
  end subroutine sample_cover

  subroutine sample_compaction()
    type(noahmp_type) :: column
    integer, parameter :: densities(*) = [120, 240, 360]
    integer, parameter :: temperatures(*) = [-15, -8, -2], pressures(*) = [780, 825, 1000]
    integer :: i, j, k, option, hour, step
    real(kind_noahmp), parameter :: layer_mass(-1:0) = [30.0, 60.0]

    allocate(column%energy%state%TemperatureSoilSnow(-1:0))
    allocate(column%config%domain%ThicknessSnowSoilLayer(-1:0))
    allocate(column%water%state%SnowIce(-1:0), column%water%state%SnowLiqWater(-1:0))
    allocate(column%water%state%SnowIceFrac(-1:0), column%water%state%SnowIceFracPrev(-1:0))
    allocate(column%water%state%IndexPhaseChange(-1:0))
    allocate(column%water%flux%CompactionSnowAging(-1:0), column%water%flux%CompactionSnowBurden(-1:0))
    allocate(column%water%flux%CompactionSnowMelt(-1:0), column%water%flux%CompactionSnowTot(-1:0))

    associate(p => column%water%param)
      p%SnowCompactBurdenFac = 0.021
      p%SnowCompactAgingFac1 = 2.5e-6
      p%SnowCompactAgingFac2 = 0.04
      p%SnowCompactAgingFac3 = 2.0
      p%SnowCompactAgingMax = 100.0
      p%SnowViscosityCoeff = 1.33e6
      p%SnowCompactmAR24 = -0.000695
      p%SnowCompactbAR24 = 0.206067
      p%SnowCompactP1AR24 = 0.017
      p%SnowCompactP2AR24 = 0.018
      p%SnowCompactP3AR24 = 0.019
      p%BurdenFacUpAR24 = 0.0315
    end associate
    column%config%domain%MainTimeStep = 900.0
    column%config%domain%NumSnowLayerNeg = -2
    column%water%state%SnowIce = layer_mass
    column%water%state%SnowLiqWater = 0.0
    column%water%state%SnowIceFracPrev = 1.0
    column%water%state%IndexPhaseChange = 0

    do i = 1, size(densities)
      do j = 1, size(temperatures)
        column%forcing%TemperatureAirRefHeight = ConstFreezePoint + temperatures(j)
        column%energy%state%TemperatureSoilSnow = column%forcing%TemperatureAirRefHeight
        do k = 1, size(pressures)
          column%forcing%PressureAirRefHeight = pressures(k) * 100.0
          do option = 1, 2
            column%config%domain%ThicknessSnowSoilLayer = layer_mass / densities(i)
            do hour = 0, 48
              write (*, *) 'compaction ', densities(i), temperatures(j), pressures(k), option, hour, &
                100.0 * column%config%domain%ThicknessSnowSoilLayer
              if (hour == 48) exit
              do step = 1, 4
                if (option == 1) then
                  call SnowpackCompaction(column)
                else
                  call SnowpackCompactionAR24(column)
                end if
              end do
            end do
          end do
        end do
      end do
    end do
  end subroutine sample_compaction

  subroutine sample_albedo()
    type(noahmp_type) :: surface
    integer, parameter :: temperatures(*) = [-15, -8, -1], zenith_angles(*) = [20, 45, 70]
    integer :: i, j, refresh, option, hour
    real(kind_noahmp), parameter :: pi = acos(-1.0_kind_noahmp)

    allocate(surface%energy%state%AlbedoSnowDif(2), surface%energy%state%AlbedoSnowDir(2))
    surface%config%domain%NumSwRadBand = 2
    surface%water%param%SnowMassFullCoverOld = 1.0
    surface%config%domain%MainTimeStep = 3600.0
    associate(p => surface%energy%param)
      p%SnowAgeFacBats = 1.0e6
      p%SnowGrowVapFacBats = 5000.0
      p%SnowGrowFrzFacBats = 10.0
      p%SnowSootFacBats = 0.3
      p%SolarZenithAdjBats = 2.0
      p%FreshSnoAlbVisBats = 0.95
      p%FreshSnoAlbNirBats = 0.65
      p%SnoAgeFacDifVisBats = 0.2
      p%SnoAgeFacDifNirBats = 0.5
      p%SzaFacDirVisBats = 0.4
      p%SzaFacDirNirBats = 0.4
      p%SnowAlbRefClass = 0.55
      p%SnowAgeFacClass = 3600.0
      p%SnowAlbFreshClass = 0.84
    end associate

    do i = 1, size(temperatures)
      surface%energy%state%TemperatureGrd = ConstFreezePoint + temperatures(i)
      do j = 1, size(zenith_angles)
        surface%config%domain%CosSolarZenithAngle = cos(zenith_angles(j) * pi / 180.0)
        do refresh = 0, 1
          do option = 1, 2
            surface%water%state%SnowWaterEquiv = 90.0
            surface%energy%state%SnowAgeNondim = 0.0
            surface%energy%state%SnowAgeFac = 0.0
            surface%energy%state%AlbedoSnowPrev = surface%energy%param%SnowAlbFreshClass
            if (option == 1) then
              call SnowAlbedoBats(surface)
            else
              surface%energy%state%AlbedoSnowDif = surface%energy%state%AlbedoSnowPrev
              surface%energy%state%AlbedoSnowDir = surface%energy%state%AlbedoSnowPrev
            end if
            call write_albedo(surface, temperatures(i), zenith_angles(j), refresh, option, 0)
            do hour = 1, 72
              surface%water%state%SnowWaterEquivPrev = surface%water%state%SnowWaterEquiv
              surface%water%flux%SnowfallGround = 0.0
              if (refresh == 1 .and. hour == 24) then
                surface%water%state%SnowWaterEquiv = surface%water%state%SnowWaterEquiv + 1.0
                surface%water%flux%SnowfallGround = 1.0 / surface%config%domain%MainTimeStep
              end if
              if (option == 1) then
                call SnowAgingBats(surface)
                call SnowAlbedoBats(surface)
              else
                call SnowAlbedoClass(surface)
              end if
              call write_albedo(surface, temperatures(i), zenith_angles(j), refresh, option, hour)
            end do
          end do
        end do
      end do
    end do
  end subroutine sample_albedo

  subroutine sample_phase()
    type(noahmp_type) :: column
    real(kind_noahmp) :: temp, vapor
    integer :: t10, rh, pressure, option

    allocate(column%energy%flux%RadSwDownDir(2), column%energy%flux%RadSwDownDif(2))
    column%config%domain%CosSolarZenithAngle = 0.5
    column%water%param%SnowfallDensityMax = 300.0
    associate(f => column%forcing)
      f%PrecipConvRefHeight = 0.0
      f%PrecipNonConvRefHeight = 1.0 / 3600.0
      f%PrecipShConvRefHeight = 0.0
      f%PrecipSnowRefHeight = 0.0
      f%PrecipGraupelRefHeight = 0.0
      f%PrecipHailRefHeight = 0.0
      f%RadSwDownRefHeight = 0.0
      f%RadSwVisFrac = 0.5
      f%RadSwDirFrac = 0.7
      f%WindEastwardRefHeight = 1.0
      f%WindNorthwardRefHeight = 0.0
      do t10 = -80, 80
        temp = t10 / 10.0
        f%TemperatureAirRefHeight = ConstFreezePoint + temp
        do option = 1, 3
          column%config%nmlist%OptRainSnowPartition = option
          f%PressureAirRefHeight = 90000.0
          f%SpecHumidityRefHeight = 0.004
          call ProcessAtmosForcing(column)
          write (*, *) 'phase ', option, 0, 0, t10, column%water%state%FrozenPrecipFrac
        end do

        column%config%nmlist%OptRainSnowPartition = 5
        do rh = 25, 100, 5
          ! Convert the displayed RH over liquid water to the native forcing variable.
          vapor = 610.8 * exp(17.27 * temp / (237.3 + temp)) * (rh / 100.0)
          do pressure = 60, 105, 5
            f%PressureAirRefHeight = pressure * 1000.0
            f%SpecHumidityRefHeight = 0.622 * vapor / (f%PressureAirRefHeight - 0.378 * vapor)
            call ProcessAtmosForcing(column)
            write (*, *) 'phase ', 5, rh, pressure, t10, column%water%state%FrozenPrecipFrac
          end do
        end do
      end do
    end associate
  end subroutine sample_phase

  subroutine write_albedo(surface, temperature, zenith, refresh, option, hour)
    type(noahmp_type), intent(in) :: surface
    integer, intent(in) :: temperature, zenith, refresh, option, hour
    write (*, *) 'albedo ', temperature, zenith, refresh, option, hour, &
      surface%energy%state%AlbedoSnowDif, surface%energy%state%AlbedoSnowDir
  end subroutine write_albedo
end program model_samples
