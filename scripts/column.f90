! Independent column experiment and instrumentation for NCAR Noah-MP 17751dcd.
! State advances ONLY through the unmodified SoilWaterMain routine.
! Each request occupies two lines: configuration, then n rainfall rates (mm/h).
program column_experiment
  use Machine, only: wp => kind_noahmp
  use NoahmpVarType, only: noahmp_type
  use SoilWaterMainMod, only: SoilWaterMain
  use SoilWaterDiffusionRichardsMod, only: SoilWaterDiffusionRichards
  use SoilMoistureSolverMod, only: SoilMoistureSolver
  use RunoffSubSurfaceEquiWaterTableMod, only: RunoffSubSurfaceEquiWaterTable
  use RunoffSurfaceTopModelGrdMod, only: RunoffSurfaceTopModelGrd
  use RunoffSurfaceTopModelEquiMod, only: RunoffSurfaceTopModelEqui
  use RunoffSurfaceFreeDrainMod, only: RunoffSurfaceFreeDrain
  use RunoffSurfaceBatsMod, only: RunoffSurfaceBATS
  use RunoffSurfaceVicMod, only: RunoffSurfaceVIC
  use RunoffSurfaceXinAnJiangMod, only: RunoffSurfaceXinAnJiang
  use RunoffSurfaceDynamicVicMod, only: RunoffSurfaceDynamicVic
  use SoilWaterInfilPhilipMod, only: SoilWaterInfilPhilip
  implicit none
  type(noahmp_type) :: model, probe
  integer :: ios, scheme, n, j
  real(wp), parameter :: dt=180.0_wp, dz(4)=[0.1_wp, 0.3_wp, 0.6_wp, 1.0_wp]
  real(wp), allocatable :: rates(:)
  real(wp) :: sat,wilt,fc,ks,diff,b,ax,bx,xx,bv,bd,bbv,fs,kref,dkref,psi,slope,wet,z
  real(wp) :: water, partition, spill, first_runoff, first_bottom, depth, old_store, residual
  logical :: pending

  do
    read(*,*,iostat=ios) scheme,n,wet,z,sat,wilt,fc,ks,diff,b,ax,bx,xx,bv,bd,bbv,fs,kref,dkref,psi,slope
    if (ios < 0) exit
    if (ios /= 0) error stop 'Invalid column configuration'
    if (n<1 .or. n>100000 .or. wet<=0 .or. wet>1 .or. scheme<1 .or. scheme>8 .or. scheme==5) &
      error stop 'Unsupported column configuration'
    if (scheme==1 .and. z<2) error stop 'Uniform profile requires groundwater below the soil column'
    allocate(rates(n))
    read(*,*) rates
    if (minval(rates)<0 .or. maxval(rates)*dt/3600000.0_wp > dz(1)*sat) &
      error stop 'Only nonnegative inputs in the three-substep regime are supported'
    call initialize(model)
    call initialize(probe)
    associate(s=>model%water%state, f=>model%water%flux)
      do j=1,n
        water = rates(j)*dt/3600.0_wp
        f%SoilSfcInflowMean = rates(j)/3600000.0_wp
        old_store = storage(model)
        call diagnose()
        if (pending) then
          write(*,'(A)') 'PENDING'
          exit
        end if
        call SoilWaterMain(model)
        if (abs(partition+spill-f%RunoffSurface)>1e-9_wp) error stop 'Substep surface amounts differ from SoilWaterMain'
        residual = water-f%RunoffSurface-f%RunoffSubsurface-(storage(model)-old_store)
        if (abs(residual)>1e-7_wp) error stop 'Column water budget failed'
        ! Water depths in mm per step, four end-step volumetric water contents,
        ! depth (m) used for partition, aquifer store (mm), two first 60 s depths (mm).
        ! Depth is unused outside RUN1/2 and aquifer store is unused outside RUN1.
        write(*,'(13(ES24.15E3,1X))') water-f%RunoffSurface, f%RunoffSurface, f%RunoffSubsurface, &
            partition, spill, s%SoilMoisture, depth, s%WaterStorageAquifer, first_runoff, first_bottom
      end do
    end associate
    deallocate(rates)
  end do

contains

  function storage(col) result(mm)
    type(noahmp_type),intent(in) :: col
    real(wp) :: mm
    mm=1000.0_wp*dot_product(dz,col%water%state%SoilLiqWater)+col%water%state%WaterStorageAquifer
  end function

  subroutine initialize(col)
    type(noahmp_type),intent(inout) :: col
    associate(d=>col%config%domain, opt=>col%config%nmlist, p=>col%water%param, s=>col%water%state, f=>col%water%flux)
      d%NumSoilLayer=4
      d%SoilTimeStep=dt
      d%FlagUrban=.false.
      d%FlagWetland=.false.
      d%DepthSoilLayer=[-0.1_wp,-0.4_wp,-1.0_wp,-2.0_wp]
      d%ThicknessSnowSoilLayer=dz
      opt%OptRunoffSurface=scheme
      opt%OptRunoffSubsurface=scheme
      opt%OptDynVicInfiltration=1
      opt%OptSoilPermeabilityFrozen=2
      opt%OptTileDrainage=0
      opt%OptWetlandModel=0
      if (.not.allocated(s%SoilMoisture)) then
        allocate(s%SoilMoisture(4),s%SoilLiqWater(4),s%SoilIce(4),s%SoilImpervFrac(4),s%SoilIceFrac(4), &
          s%SoilEffPorosity(4),s%SoilWatConductivity(4),s%SoilWatDiffusivity(4),f%TranspWatLossSoilMean(4))
        allocate(p%SoilMoistureSat(4),p%SoilMoistureWilt(4),p%SoilMoistureFieldCap(4),p%SoilMatPotentialSat(4), &
          p%SoilExpCoeffB(4),p%SoilWatConductivitySat(4),p%SoilWatDiffusivitySat(4))
      end if
      p%SoilMoistureSat=sat
      p%SoilMoistureWilt=wilt
      p%SoilMoistureFieldCap=fc
      p%SoilMatPotentialSat=psi
      p%SoilWatConductivitySat=ks
      p%SoilWatDiffusivitySat=diff
      p%SoilExpCoeffB=b
      p%SoilSfcSatFracMax=fs
      p%SoilInfilMaxCoeff=kref*ks/dkref
      p%InfilFacVic=bv
      p%InfilFacDynVic=bd
      p%InfilHeteroDynVic=bbv
      p%TensionWatDistrInfl=ax
      p%TensionWatDistrShp=bx
      p%FreeWatDistrShp=xx
      p%SoilDrainSlope=slope
      ! TIMEAN, ROUS, CMIC from the pinned NoahmpTable.TBL.
      p%GridTopoIndex=10.5_wp
      p%SpecYieldGw=0.20_wp
      p%MicroPoreContent=0.80_wp
      s%SoilIce=0
      s%SoilIceMax=0
      s%SoilIceFrac=0
      s%SoilImpervFrac=0
      s%SoilImpervFracMax=0
      s%SoilEffPorosity=sat
      s%SoilMoisture=wet*sat
      s%SoilLiqWater=s%SoilMoisture
      s%WaterTableDepth=z
      s%WaterStorageAquifer=0
      if (scheme==1) s%WaterStorageAquifer=(27.0_wp-z)*1000.0_wp*p%SpecYieldGw
      s%WaterStorageSoilAqf=s%WaterStorageAquifer
      s%TileDrainFrac=0
      f%TileDrain=0
      f%EvapSoilSfcLiqMean=0
      f%TranspWatLossSoilMean=0
    end associate
  end subroutine

  ! Probe a separate state using the same upstream routines. The returned
  ! InfilRateSfc and SoilSaturationExcess only describe the last fine step.
  ! No probe result feeds into SoilWaterMain.
  subroutine diagnose()
    real(wp),allocatable :: a(:), bdiag(:), c(:), rhs(:)
    real(wp),parameter :: fine=dt/3.0_wp
    real(wp) :: acc
    integer :: k
    allocate(a(4),bdiag(4),c(4),rhs(4))
    pending=.false.
    partition=0
    depth=0
    associate(s=>probe%water%state, f=>probe%water%flux)
      s%WaterTableDepth=model%water%state%WaterTableDepth
      s%SoilMoisture=model%water%state%SoilMoisture
      spill=1000.0_wp*dot_product(dz,max(0.0_wp,model%water%state%SoilLiqWater-sat))
      s%SoilLiqWater=min(sat,model%water%state%SoilLiqWater)
      f%SoilSfcInflowMean=model%water%flux%SoilSfcInflowMean
      f%RunoffSurface=0
      f%RunoffSubsurface=0
      f%InfilRateSfc=0
      if (scheme==2) call RunoffSubSurfaceEquiWaterTable(probe)
      if (scheme==1 .or. scheme==2) depth=s%WaterTableDepth
      acc=1e-6_wp
      call surface(dt,acc)
      if (pending) return
      acc=1e-6_wp
      do k=1,3
        if (f%SoilSfcInflowMean>0 .and. (scheme==3 .or. scheme>=6)) call surface(fine,acc)
        if (pending) return
        call SoilWaterDiffusionRichards(probe,a,bdiag,c,rhs)
        call SoilMoistureSolver(probe,fine,a,bdiag,c,rhs)
        if (k==1) then
          first_runoff=f%RunoffSurface*fine*1000.0_wp
          first_bottom=f%DrainSoilBot*fine*1000.0_wp
        end if
        partition=partition+f%RunoffSurface*fine*1000.0_wp
        spill=spill+s%SoilSaturationExcess*1000.0_wp
      end do
    end associate
  end subroutine

  subroutine surface(duration,acc)
    real(wp),intent(in) :: duration
    real(wp),intent(inout) :: acc
    real(wp) :: check_acc, cap
    select case(scheme)
    case(1)
      call RunoffSurfaceTopModelGrd(probe)
    case(2)
      call RunoffSurfaceTopModelEqui(probe)
    case(3)
      call RunoffSurfaceFreeDrain(probe,duration)
    case(4)
      call RunoffSurfaceBATS(probe)
    case(6)
      call RunoffSurfaceVIC(probe,duration)
    case(7)
      call RunoffSurfaceXinAnJiang(probe,duration)
    case(8)
      ! Avoid both v5.2.1 paths that can read DepthYTmp before assigning it
      ! (RunoffSurfaceDynamicVicMod.F90, L157 and L234). Screen every call.
      check_acc=acc
      call SoilWaterInfilPhilip(probe,duration,0,check_acc,cap)
      pending=(1.0_wp+bbv)*cap*duration < probe%water%flux%SoilSfcInflowMean*duration
      if (.not.pending) call RunoffSurfaceDynamicVic(probe,duration,acc)
    end select
  end subroutine
end program
